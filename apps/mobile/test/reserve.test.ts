import { describe, expect, it } from 'vitest';
import { keyFor, clearKey } from '../src/state/reserveKey';
import { makeDevReservations } from '../src/reservations/dev';

const L = (q: number) => [{ set: '42227', quantity: q, offerVersion: 1 }];
describe('idempotency key', () => {
  it('is stable across retries of the same bag and changes when the bag or versions change', () => {
    clearKey(); const a = keyFor('dbayeh', L(1));
    expect(keyFor('dbayeh', L(1))).toBe(a);
    expect(keyFor('dbayeh', L(2))).not.toBe(a);
    const b = keyFor('dbayeh', L(2)); expect(keyFor('verdun', L(2))).not.toBe(b);
    expect(keyFor('dbayeh', [{ set: '42227', quantity: 2, offerVersion: 2 }])).not.toBe(b);
  });
  it('a new key is issued after a terminal answer', () => { const a = keyFor('dbayeh', L(1)); clearKey(); expect(keyFor('dbayeh', L(1))).not.toBe(a); });
});
describe('dev reservations', () => {
  it('replaying a key returns the same reservation; the pickup code stays hidden until Ready', async () => {
    const c = makeDevReservations(); const p = { store: 'dbayeh', lines: L(1), key: 'k1' };
    const a = await c.create('t', p), b = await c.create('t', p);
    expect(b.id).toBe(a.id); expect(a.status).toBe('pending'); expect(a.pickupCode).toBeNull();
    expect((await c.cancel('t', a.id)).status).toBe('cancelled');
  });
});
