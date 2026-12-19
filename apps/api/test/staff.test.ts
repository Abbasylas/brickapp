import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { hash } from 'argon2';
import { boot, type Ctx } from './helpers.js';
import { SessionService } from '../src/auth/session.service.js';
import { uuidv7, encrypt } from '../src/common/crypto.js';
import { totpAt } from '../src/staff/totp.js';
import { loadConfig } from '../src/config.js';

let c: Ctx, sessions: SessionService, n = 0, k = 0;
const login = (email = 'staff@example.test', password = 'dev-password-change-me', totp?: string) => c.call('POST', '/v1/staff/auth/login', { body: { email, password, totp } });
async function member() {
  const id = uuidv7();
  await c.db.member.create({ data: { id, phoneLookup: String(++n + 9000).padStart(64, '0'), phoneEnc: 'x', phoneLast2: '42', verifiedAt: c.clock.now() } });
  return { id, token: await sessions.signAccess(id) };
}
async function reserveAt(store: string, set: string) {
  const m = await member();
  const o = await c.db.branchOffer.findFirstOrThrow({ where: { store: { slug: store }, set: { setNumber: set } } });
  const r = await c.call('POST', '/v1/reservations', { token: m.token, headers: { 'idempotency-key': `staff-test-${++k}-abcdefgh` }, body: { store, lines: [{ set, quantity: 1, offerVersion: o.sourceVersion }] } });
  expect(r.status).toBe(201);
  return { ...m, rid: r.body.id as string };
}
async function limitedStaff(slug: string, role = 'staff') {
  const s = await c.db.store.findUniqueOrThrow({ where: { slug } });
  const id = uuidv7(), email = `${slug}-${role}@example.test`;
  await c.db.staffUser.create({ data: { id, email, passwordHash: await hash('pw-for-tests-123'), roles: { create: { storeId: s.id, role } } } });
  return (await login(email, 'pw-for-tests-123')).body.accessToken as string;
}

beforeAll(async () => { c = await boot(); sessions = c.app.get(SessionService); });
afterAll(async () => { await c.close(); });
beforeEach(async () => { await c.reset(); });

describe('staff', () => {
  it('logs in with the right password only; the error never says which part was wrong', async () => {
    expect((await login()).status).toBe(200);
    const bad = await login('staff@example.test', 'nope'), ghost = await login('ghost@example.test', 'nope');
    expect(bad.status).toBe(401); expect(ghost.status).toBe(401);
    expect(bad.body.error.message).toBe(ghost.body.error.message);
  });

  it('rate-limits password guessing', async () => {
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await login('staff@example.test', 'wrong')).status;
    expect(last).toBe(429);
  });

  it('requires a valid TOTP when one is configured', async () => {
    const secret = 'JBSWY3DPEHPK3PXP', cfg = loadConfig();
    await c.db.staffUser.update({ where: { email: 'staff@example.test' }, data: { totpSecretEnc: encrypt(cfg.PHONE_ENC_KEY, secret) } });
    expect((await login()).status).toBe(401);
    expect((await login('staff@example.test', 'dev-password-change-me', '000000')).status).toBe(401);
    const code = totpAt(secret, c.clock.now().getTime());
    expect((await login('staff@example.test', 'dev-password-change-me', code)).status).toBe(200);
  });

  it('member tokens cannot call staff routes, and staff tokens cannot call member routes', async () => {
    const m = await member();
    expect((await c.call('GET', '/v1/staff/stores', { token: m.token })).status).toBe(401);
    const t = (await login()).body.accessToken;
    expect((await c.call('GET', '/v1/reservations', { token: t })).status).toBe(401);
    expect((await c.call('GET', '/v1/staff/stores')).status).toBe(401);
  });

  it('staff see only their own branch; other branches and reservations are BRANCH_FORBIDDEN', async () => {
    const r = await reserveAt('dbayeh', '42227');
    const achrafieh = await limitedStaff('achrafieh');
    const dbayeh = await limitedStaff('dbayeh');
    expect((await c.call('GET', '/v1/staff/stores', { token: achrafieh })).body.items.map((s: { slug: string }) => s.slug)).toEqual(['achrafieh']);
    expect((await c.call('GET', '/v1/staff/stores/dbayeh/reservations', { token: achrafieh })).status).toBe(403);
    const acc = await c.call('POST', `/v1/staff/reservations/${r.rid}/accept`, { token: achrafieh });
    expect(acc.status).toBe(403); expect(acc.body.error.code).toBe('BRANCH_FORBIDDEN');
    expect((await c.call('PUT', '/v1/staff/stores/dbayeh/stock/42227', { token: achrafieh, body: { onHand: 99 } })).status).toBe(403);
    expect((await c.call('GET', '/v1/staff/stores/dbayeh/reservations', { token: dbayeh })).body.items).toHaveLength(1);
    // unknown store looks identical to a forbidden one
    expect((await c.call('GET', '/v1/staff/stores/nowhere/reservations', { token: achrafieh })).status).toBe(403);
  });

  it('accept → member sees the code → collect with the code commits the sale', async () => {
    const r = await reserveAt('dbayeh', '42227');
    const t = (await login()).body.accessToken;
    const list = await c.call('GET', '/v1/staff/stores/dbayeh/reservations', { token: t });
    expect(JSON.stringify(list.body)).not.toMatch(/pickupCode|phoneEnc/);
    expect((await c.call('POST', `/v1/staff/reservations/${r.rid}/accept`, { token: t })).status).toBe(204);
    const mine = await c.call('GET', `/v1/reservations/${r.rid}`, { token: r.token });
    expect(mine.body.status).toBe('ready');
    const bad = await c.call('POST', `/v1/staff/reservations/${r.rid}/collect`, { token: t, body: { code: 'ZZZZZZ' } });
    expect(bad.status).toBe(403);
    expect((await c.call('POST', `/v1/staff/reservations/${r.rid}/collect`, { token: t, body: { code: mine.body.pickupCode } })).status).toBe(204);
    const inv = await c.db.inventory.findFirstOrThrow({ where: { store: { slug: 'dbayeh' }, set: { setNumber: '42227' } } });
    expect(inv.onHand).toBe(3); expect(inv.reserved).toBe(0);
    expect((await c.call('POST', `/v1/staff/reservations/${r.rid}/collect`, { token: t, body: { code: mine.body.pickupCode } })).status).toBe(409);
  });

  it('decline frees the stock', async () => {
    const r = await reserveAt('dbayeh', '42227');
    const t = (await login()).body.accessToken;
    expect((await c.call('POST', `/v1/staff/reservations/${r.rid}/decline`, { token: t })).status).toBe(204);
    expect((await c.db.inventory.findFirstOrThrow({ where: { store: { slug: 'dbayeh' }, set: { setNumber: '42227' } } })).reserved).toBe(0);
  });

  it('stock updates are visible to the lookup; a restock is recorded once on unavailable→available', async () => {
    const t = (await login()).body.accessToken;
    const gtin = '2000000422275';
    expect((await c.call('GET', `/v1/lookup?store=verdun&gtin=${gtin}`)).body.branch.stock.status).toBe('sold_out');
    expect((await c.call('PUT', '/v1/staff/stores/verdun/stock/42227', { token: t, body: { onHand: 5 } })).status).toBe(204);
    expect((await c.call('PUT', '/v1/staff/stores/verdun/stock/42227', { token: t, body: { onHand: 6 } })).status).toBe(204);
    expect((await c.call('GET', `/v1/lookup?store=verdun&gtin=${gtin}`)).body.branch.stock.status).toBe('in_stock');
    expect(await c.db.restockEvent.count()).toBe(1);
  });

  it('only managers can change prices, and the version bumps', async () => {
    const staff = await limitedStaff('dbayeh'), mgr = await limitedStaff('dbayeh', 'manager');
    expect((await c.call('PUT', '/v1/staff/stores/dbayeh/price/42227', { token: staff, body: { priceMinor: 8400 } })).status).toBe(403);
    const before = await c.db.branchOffer.findFirstOrThrow({ where: { store: { slug: 'dbayeh' }, set: { setNumber: '42227' } } });
    expect((await c.call('PUT', '/v1/staff/stores/dbayeh/price/42227', { token: mgr, body: { priceMinor: 8400 } })).status).toBe(204);
    const after = await c.db.branchOffer.findFirstOrThrow({ where: { store: { slug: 'dbayeh' }, set: { setNumber: '42227' } } });
    expect(after.sourceVersion).toBe(before.sourceVersion + 1); expect(Number(after.priceMinor)).toBe(8400);
  });
});
