import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { boot, type Ctx } from './helpers.js';
import { SessionService } from '../src/auth/session.service.js';
import { InventoryService } from '../src/catalog/inventory.service.js';
import { NotificationsService } from '../src/notifications/notifications.service.js';
import { LogPushAdapter } from '../src/adapters/push.js';
import { PUSH } from '../src/adapters/push.js';
import { uuidv7 } from '../src/common/crypto.js';

let c: Ctx, sessions: SessionService, inv: InventoryService, notes: NotificationsService, push: LogPushAdapter, n = 0;
async function member() {
  const id = uuidv7();
  await c.db.member.create({ data: { id, phoneLookup: String(++n + 7000).padStart(64, '0'), phoneEnc: 'x', phoneLast2: '00', verifiedAt: c.clock.now() } });
  return { id, token: await sessions.signAccess(id) };
}
const ids = async (store: string, set: string) => ({ s: (await c.db.store.findUniqueOrThrow({ where: { slug: store } })).id, p: (await c.db.productSet.findUniqueOrThrow({ where: { setNumber: set } })).id });

beforeAll(async () => { c = await boot(); sessions = c.app.get(SessionService); inv = c.app.get(InventoryService); notes = c.app.get(NotificationsService); push = c.app.get<LogPushAdapter>(PUSH); });
afterAll(async () => { await c.close(); });
beforeEach(async () => { await c.reset(); push.sent.length = 0; });

describe('restock alerts', () => {
  it('one notification per unavailable→available transition, not per stock change or per tick', async () => {
    const m = await member(), { s, p } = await ids('verdun', '42227');
    await c.call('PUT', '/v1/me/push-token', { token: m.token, body: { token: 'ExponentPushToken[abcdefghij]', platform: 'ios' } });
    expect((await c.call('PUT', '/v1/me/alerts', { token: m.token, body: { store: 'verdun', set: '42227' } })).status).toBe(204);
    await notes.dispatchRestocks(); expect(push.sent).toHaveLength(0); // still sold out
    await inv.setOnHand(s, p, 3); await inv.setOnHand(s, p, 5); // second change is not a new transition
    await notes.dispatchRestocks(); await notes.dispatchRestocks();
    expect(push.sent).toHaveLength(1);
    expect(push.sent[0]!.tokens).toEqual(['ExponentPushToken[abcdefghij]']);
    // sells out, then comes back: a new event, a new notification
    c.clock.advance(60_000);
    await inv.setOnHand(s, p, 0); c.clock.advance(60_000); await inv.setOnHand(s, p, 2);
    await notes.dispatchRestocks();
    expect(push.sent).toHaveLength(2);
  });

  it('unsubscribed, cleared and deleted-member alerts are never notified; other stores are unaffected', async () => {
    const a = await member(), b = await member(), d = await member(), { s, p } = await ids('verdun', '42227');
    for (const m of [a, b, d]) { await c.call('PUT', '/v1/me/alerts', { token: m.token, body: { store: 'verdun', set: '42227' } }); await c.call('PUT', '/v1/me/push-token', { token: m.token, body: { token: `ExponentPushToken[${m.id.slice(-10)}]`, platform: 'android' } }); }
    await c.call('DELETE', '/v1/me/alerts?store=verdun&set=42227', { token: a.token });
    await c.db.member.update({ where: { id: d.id }, data: { deletedAt: c.clock.now() } });
    await inv.setOnHand(s, p, 4);
    await notes.dispatchRestocks();
    expect(push.sent).toHaveLength(1);
    expect(push.sent[0]!.tokens[0]).toContain(b.id.slice(-10));
    expect(JSON.stringify(push.sent)).not.toMatch(/\+961|71123456/); // no phone numbers in payloads
  });
});

describe('/me', () => {
  it('wishlist merge is idempotent and ignores unknown sets', async () => {
    const m = await member();
    const r1 = await c.call('POST', '/v1/me/wishes/merge', { token: m.token, body: { sets: ['42227', '71847', '99999999'] } });
    expect(r1.status).toBe(201);
    await c.call('POST', '/v1/me/wishes/merge', { token: m.token, body: { sets: ['42227', '31215'] } });
    const w = await c.call('GET', '/v1/me/wishes', { token: m.token });
    expect(w.body.items.map((x: { set: string }) => x.set).sort()).toEqual(['31215', '42227', '71847']);
    expect((await c.call('PUT', '/v1/me/wishes/42227', { token: m.token })).status).toBe(204); // re-adding is fine
    expect((await c.call('DELETE', '/v1/me/wishes/42227', { token: m.token })).status).toBe(204);
  });

  it('wishlist carries per-store price/stock and never invents a price', async () => {
    const m = await member();
    await c.call('PUT', '/v1/me/wishes/42227', { token: m.token });
    const w = await c.call('GET', '/v1/me/wishes?store=verdun', { token: m.token });
    expect(w.body.items[0].branch.stock.status).toBe('sold_out');
    expect(w.body.items[0].branch.offer.priceMinor).not.toBe(0);
  });

  it('builds: progress stays in range and belongs to the member', async () => {
    const a = await member(), b = await member();
    const made = await c.call('POST', '/v1/me/builds', { token: a.token, body: { set: '42227', totalBags: 6, currentBag: 2 } });
    expect(made.status).toBe(201);
    const id = made.body.id;
    expect((await c.call('PATCH', `/v1/me/builds/${id}`, { token: a.token, body: { currentBag: 7 } })).status).toBe(422);
    expect((await c.call('PATCH', `/v1/me/builds/${id}`, { token: a.token, body: { currentBag: 3 } })).status).toBe(200);
    expect((await c.call('PATCH', `/v1/me/builds/${id}`, { token: b.token, body: { currentBag: 1 } })).status).toBe(404);
    expect((await c.call('GET', '/v1/me/builds', { token: b.token })).body.items).toHaveLength(0);
  });

  it('account deletion erases PII, revokes sessions and removes personal data', async () => {
    const m = await member();
    await c.call('PUT', '/v1/me/wishes/42227', { token: m.token });
    await c.call('PUT', '/v1/me/push-token', { token: m.token, body: { token: 'ExponentPushToken[zzzzzzzzzz]', platform: 'ios' } });
    expect((await c.call('DELETE', '/v1/me', { token: m.token })).status).toBe(202);
    const row = await c.db.member.findUniqueOrThrow({ where: { id: m.id } });
    expect(row.deletedAt).not.toBeNull(); expect(row.phoneEnc).not.toBe('x'.repeat(1)); expect(row.displayName).toBeNull();
    expect(await c.db.wish.count({ where: { memberId: m.id } })).toBe(0);
    expect(await c.db.pushToken.count({ where: { memberId: m.id } })).toBe(0);
    expect(await c.db.session.count({ where: { memberId: m.id, revokedAt: null } })).toBe(0);
    expect((await c.call('GET', '/v1/me', { token: m.token })).status).toBe(401);
  });
});

describe('push token', () => {
  it('registers and clears only the caller\'s tokens', async () => {
    const a = await member(), b = await member();
    await c.call('PUT', '/v1/me/push-token', { token: a.token, body: { token: 'ExponentPushToken[aaaaaaaaaa]', platform: 'ios' } });
    await c.call('PUT', '/v1/me/push-token', { token: b.token, body: { token: 'ExponentPushToken[bbbbbbbbbb]', platform: 'android' } });
    expect((await c.call('DELETE', '/v1/me/push-token', { token: a.token })).status).toBe(204);
    expect(await c.db.pushToken.count({ where: { memberId: a.id } })).toBe(0);
    expect(await c.db.pushToken.count({ where: { memberId: b.id } })).toBe(1);
  });
});
