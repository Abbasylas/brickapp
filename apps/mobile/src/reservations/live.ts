import { ReserveError, type ReservationsClient, type Reservation, type ReserveErrorCode } from './types';
export function makeLiveReservations(base: string): ReservationsClient {
  async function call<T>(method: string, path: string, token: string, body?: unknown, key?: string): Promise<T> {
    let res: Response;
    try { res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, ...(key ? { 'idempotency-key': key } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }); }
    catch { throw new ReserveError('OFFLINE'); }
    const json = (await res.json().catch(() => null)) as { error?: { code?: string; details?: { lines?: never[] } } } | null;
    if (res.ok) return json as T;
    const code = json?.error?.code as ReserveErrorCode | undefined;
    throw new ReserveError(code && ['QUOTE_CHANGED', 'INSUFFICIENT_STOCK', 'TOO_MANY_OPEN_RESERVATIONS', 'RESERVATIONS_UNAVAILABLE', 'IDEMPOTENCY_KEY_REUSED', 'UNAUTHORIZED'].includes(code) ? code : 'UNEXPECTED', json?.error?.details?.lines ?? []);
  }
  return {
    create: (t, p) => call<Reservation>('POST', '/v1/reservations', t, { store: p.store, lines: p.lines }, p.key),
    get: (t, id) => call('GET', `/v1/reservations/${id}`, t),
    list: async (t) => (await call<{ items: Reservation[] }>('GET', '/v1/reservations', t)).items,
    cancel: (t, id) => call('POST', `/v1/reservations/${id}/cancel`, t),
  };
}
