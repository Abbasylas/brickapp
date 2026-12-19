import { ReserveError, type Reservation, type ReservationsClient } from './types';
import { DEMO_SETS } from '@brick/contracts';

/** DEV ONLY (fixtures + fake sign-in). A pending reservation turns Ready after 8 seconds so every state can be seen. */
export function makeDevReservations(): ReservationsClient {
  const all = new Map<string, Reservation & { t0: number }>(); const keys = new Map<string, string>();
  const view = (r: Reservation & { t0: number }): Reservation => {
    if (r.status === 'pending' && Date.now() - r.t0 > 8000) { r.status = 'ready'; r.pickupCode = 'K7M4QX'; r.collectBy = new Date(Date.now() + 24 * 3600e3).toISOString(); r.pendingExpiresAt = null; }
    const { t0: _t, ...rest } = r; void _t; return { ...rest, pickupCode: r.status === 'ready' ? r.pickupCode : null };
  };
  return {
    async create(_t, p) {
      const ex = keys.get(p.key); if (ex) return view(all.get(ex)!);
      const unpriced = p.lines.filter((l) => DEMO_SETS.find((x) => x.set === l.set)?.priceMinor == null); // like the API: no known price, no hold
      if (unpriced.length) throw new ReserveError('QUOTE_CHANGED', unpriced.map((l) => ({ set: l.set, reason: 'price_unavailable' })));
      const lines = p.lines.map((l) => { const d = DEMO_SETS.find((x) => x.set === l.set)!; return { set: l.set, name: d.name, imageKey: d.art, quantity: l.quantity, unit: { priceMinor: d.priceMinor!, currency: 'USD' } }; });
      const id = `dev-${all.size + 1}`; const r = { id, ref: 'BS-D3V' + (all.size + 1), status: 'pending' as const, store: { slug: p.store, name: p.store }, subtotal: { priceMinor: lines.reduce((a, l) => a + l.unit.priceMinor * l.quantity, 0), currency: 'USD' }, payment: 'pay_at_store' as const, pickupCode: null, pendingExpiresAt: new Date(Date.now() + 2 * 3600e3).toISOString(), collectBy: null, createdAt: new Date().toISOString(), lines, t0: Date.now() };
      all.set(id, r); keys.set(p.key, id); return view(r);
    },
    async get(_t, id) { const r = all.get(id); if (!r) throw new ReserveError('UNEXPECTED'); return view(r); },
    async list() { return [...all.values()].map(view).reverse(); },
    async cancel(_t, id) { const r = all.get(id); if (!r) throw new ReserveError('UNEXPECTED'); r.status = 'cancelled'; return view(r); },
  };
}
