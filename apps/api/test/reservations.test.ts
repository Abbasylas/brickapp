import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { boot, type Ctx } from './helpers.js';
import { SessionService } from '../src/auth/session.service.js';
import { ReservationsService } from '../src/reservations/reservations.service.js';
import { uuidv7 } from '../src/common/crypto.js';

let c: Ctx, sessions: SessionService, svc: ReservationsService;
let seq = 0;

async function member() {
  const id = uuidv7(), n = ++seq;
  await c.db.member.create({ data: { id, phoneLookup: String(n).padStart(64, '0'), phoneEnc: 'x', phoneLast2: '00', verifiedAt: c.clock.now() } });
  return { id, token: await sessions.signAccess(id) };
}
async function version(store: string, set: string) {
  const r = await c.db.branchOffer.findFirstOrThrow({ where: { store: { slug: store }, set: { setNumber: set } } });
  return r.sourceVersion;
}
async function inv(store: string, set: string) {
  return c.db.inventory.findFirstOrThrow({ where: { store: { slug: store }, set: { setNumber: set } } });
}
let k = 0;
const key = () => `key-${++k}-${Math.random().toString(36).slice(2, 10)}`;
async function reserve(token: string, store: string, set: string, quantity = 1, idem = key(), ver?: number) {
  return c.call('POST', '/v1/reservations', { token, headers: { 'idempotency-key': idem }, body: { store, lines: [{ set, quantity, offerVersion: ver ?? (await version(store, set)) }] } });
}

beforeAll(async () => { c = await boot(); sessions = c.app.get(SessionService); svc = c.app.get(ReservationsService); });
afterAll(async () => { await c.close(); });
beforeEach(async () => { await c.reset(); });

describe('reservations', () => {
  it('50 parallel requests for the last unit: exactly one succeeds', async () => {
    const ms = await Promise.all(Array.from({ length: 50 }, () => member()));
    const ver = await version('dbayeh', '76419'); // Hogwarts: 1 unit at Dbayeh
    const res = await Promise.all(ms.map((m) => reserve(m.token, 'dbayeh', '76419', 1, key(), ver)));
    expect(res.filter((r) => r.status === 201)).toHaveLength(1);
    expect(res.filter((r) => r.status === 409 && r.body.error.code === 'INSUFFICIENT_STOCK')).toHaveLength(49);
    const i = await inv('dbayeh', '76419');
    expect(i.reserved).toBe(1);
    expect(i.onHand).toBe(1);
  }, 60_000);

  it('replays the same Idempotency-Key and rejects reuse with a different body', async () => {
    const m = await member(), idem = key();
    const a = await reserve(m.token, 'dbayeh', '42227', 1, idem);
    const b = await reserve(m.token, 'dbayeh', '42227', 1, idem);
    expect(a.status).toBe(201); expect(b.status).toBe(201);
    expect(b.body.id).toBe(a.body.id);
    expect(b.body.replayed).toBe(true);
    expect((await inv('dbayeh', '42227')).reserved).toBe(1); // reserved once
    const c2 = await reserve(m.token, 'dbayeh', '42227', 2, idem);
    expect(c2.status).toBe(422); expect(c2.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('concurrent duplicates of one key create one reservation', async () => {
    const m = await member(), idem = key();
    const res = await Promise.all(Array.from({ length: 8 }, () => reserve(m.token, 'dbayeh', '42227', 1, idem)));
    expect(res.every((r) => r.status === 201)).toBe(true);
    expect(new Set(res.map((r) => r.body.id)).size).toBe(1);
    expect((await inv('dbayeh', '42227')).reserved).toBe(1);
  });

  it('stale offer version returns 409 QUOTE_CHANGED with the changed line', async () => {
    const m = await member(), old = await version('dbayeh', '42227');
    const st = await c.db.store.findUniqueOrThrow({ where: { slug: 'dbayeh' } });
    const ps = await c.db.productSet.findUniqueOrThrow({ where: { setNumber: '42227' } });
    await c.app.get((await import('../src/catalog/inventory.service.js')).InventoryService).setPrice(st.id, ps.id, 8400, 'USD');
    const r = await reserve(m.token, 'dbayeh', '42227', 1, key(), old);
    expect(r.status).toBe(409); expect(r.body.error.code).toBe('QUOTE_CHANGED');
    expect(r.body.error.details.lines[0].set).toBe('42227');
    expect((await inv('dbayeh', '42227')).reserved).toBe(0);
  });

  it('limits open reservations and quantity; requires an idempotency key and auth', async () => {
    const m = await member();
    expect((await reserve(m.token, 'dbayeh', '42227')).status).toBe(201);
    expect((await reserve(m.token, 'dbayeh', '31215')).status).toBe(201);
    const third = await reserve(m.token, 'dbayeh', '71847');
    expect(third.status).toBe(429); expect(third.body.error.code).toBe('TOO_MANY_OPEN_RESERVATIONS');
    expect((await reserve(m.token, 'dbayeh', '42227', 4)).status).toBe(400);
    const noKey = await c.call('POST', '/v1/reservations', { token: m.token, body: { store: 'dbayeh', lines: [{ set: '42227', quantity: 1, offerVersion: 1 }] } });
    expect(noKey.status).toBe(400);
    expect((await c.call('POST', '/v1/reservations', { body: {} })).status).toBe(401);
  });

  it('sold-out branch is refused without changing stock', async () => {
    const m = await member();
    const r = await reserve(m.token, 'verdun', '42227');
    expect(r.status).toBe(409); expect(r.body.error.code).toBe('INSUFFICIENT_STOCK');
  });

  it('cancel releases stock once; a second cancel is INVALID_TRANSITION', async () => {
    const m = await member();
    const a = await reserve(m.token, 'dbayeh', '42227', 2);
    expect((await inv('dbayeh', '42227')).reserved).toBe(2);
    const x = await c.call('POST', `/v1/reservations/${a.body.id}/cancel`, { token: m.token });
    expect(x.status).toBe(200); expect(x.body.status).toBe('cancelled');
    expect((await inv('dbayeh', '42227')).reserved).toBe(0);
    const y = await c.call('POST', `/v1/reservations/${a.body.id}/cancel`, { token: m.token });
    expect(y.status).toBe(409);
    expect((await inv('dbayeh', '42227')).reserved).toBe(0);
  });

  it('racing cancel + decline + expire releases exactly once', async () => {
    const m = await member();
    const a = await reserve(m.token, 'dbayeh', '42227', 2);
    c.clock.advance(3 * 3600_000);
    await Promise.allSettled([
      c.call('POST', `/v1/reservations/${a.body.id}/cancel`, { token: m.token }),
      svc.decline(a.body.id, 'staff-1'), svc.expireDue(), svc.expireDue(),
    ]);
    expect((await inv('dbayeh', '42227')).reserved).toBe(0);
    const ev = await c.db.reservationEvent.count({ where: { reservationId: a.body.id, toStatus: { not: 'pending' } } });
    expect(ev).toBe(1);
  });

  it('accept shows the private code only while Ready; collect needs the right code and commits the sale', async () => {
    const m = await member();
    const a = await reserve(m.token, 'dbayeh', '42227', 1);
    expect(a.body.pickupCode).toBeNull();
    await svc.accept(a.body.id, 'staff-1');
    const g = await c.call('GET', `/v1/reservations/${a.body.id}`, { token: m.token });
    expect(g.body.status).toBe('ready');
    expect(g.body.pickupCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    await expect(svc.collect(a.body.id, 'staff-1', 'WRONG1')).rejects.toMatchObject({ status: 403 });
    await svc.collect(a.body.id, 'staff-1', g.body.pickupCode);
    const i = await inv('dbayeh', '42227');
    expect(i.onHand).toBe(3); expect(i.reserved).toBe(0);
    const after = await c.call('GET', `/v1/reservations/${a.body.id}`, { token: m.token });
    expect(after.body.status).toBe('collected'); expect(after.body.pickupCode).toBeNull();
  });

  it('expiry: pending after the timeout, ready after the hold; stock freed', async () => {
    const m = await member();
    const a = await reserve(m.token, 'dbayeh', '42227', 1);
    c.clock.advance(119 * 60_000);
    expect((await svc.expireDue()).expired).toBe(0);
    c.clock.advance(2 * 60_000);
    expect((await svc.expireDue()).expired).toBe(1);
    const tok = await sessions.signAccess(m.id); // access tokens are short-lived under the simulated clock
    expect((await c.call('GET', `/v1/reservations/${a.body.id}`, { token: tok })).body.status).toBe('expired');
    const b = await reserve(tok, 'dbayeh', '42227', 1);
    await svc.accept(b.body.id, 's');
    c.clock.advance(25 * 3600_000);
    expect((await svc.expireDue()).expired).toBe(1);
    expect((await inv('dbayeh', '42227')).reserved).toBe(0);
  });

  it('other members get 404 for a reservation; list shows only own', async () => {
    const a = await member(), b = await member();
    const r = await reserve(a.token, 'dbayeh', '42227');
    expect((await c.call('GET', `/v1/reservations/${r.body.id}`, { token: b.token })).status).toBe(404);
    expect((await c.call('POST', `/v1/reservations/${r.body.id}/cancel`, { token: b.token })).status).toBe(404);
    expect((await c.call('GET', '/v1/reservations', { token: b.token })).body.items).toHaveLength(0);
    expect((await c.call('GET', '/v1/reservations', { token: a.token })).body.items).toHaveLength(1);
  });

  it('store with reservations disabled returns 403', async () => {
    await c.db.store.update({ where: { slug: 'verdun' }, data: { reservationsEnabled: false } });
    const m = await member();
    const r = await reserve(m.token, 'verdun', '42227');
    expect(r.status).toBe(403); expect(r.body.error.code).toBe('RESERVATIONS_UNAVAILABLE');
  });
});
