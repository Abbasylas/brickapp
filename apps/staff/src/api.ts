const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000';
export class ApiError extends Error { constructor(public status: number, public code: string) { super(code); } }
export type Line = { set: string; name: string; quantity: number };
export type Res = { id: string; ref: string; status: string; createdAt: string; pendingExpiresAt: string | null; collectBy: string | null; subtotal: { priceMinor: number; currency: string }; member: { name: string | null; phoneLast2: string }; lines: Line[] };
export type StoreRole = { slug: string; name: string; role: 'staff' | 'manager' };

let token: string | null = null; // in memory only: closing the tab signs out
export const setToken = (t: string | null) => { token = t; };
async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const r = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (r.status === 204) return undefined as T;
  const j = (await r.json().catch(() => null)) as { error?: { code?: string } } | null;
  if (!r.ok) throw new ApiError(r.status, j?.error?.code ?? 'UNEXPECTED');
  return j as T;
}
export const api = {
  login: (email: string, password: string, totp?: string) => call<{ accessToken: string; staff: { email: string } }>('POST', '/v1/staff/auth/login', { email, password, ...(totp ? { totp } : {}) }),
  stores: () => call<{ items: StoreRole[] }>('GET', '/v1/staff/stores').then((x) => x.items),
  list: (slug: string) => call<{ items: Res[] }>('GET', `/v1/staff/stores/${slug}/reservations`).then((x) => x.items),
  accept: (id: string) => call<void>('POST', `/v1/staff/reservations/${id}/accept`),
  decline: (id: string) => call<void>('POST', `/v1/staff/reservations/${id}/decline`),
  collect: (id: string, code: string) => call<void>('POST', `/v1/staff/reservations/${id}/collect`, { code }),
  setStock: (slug: string, set: string, onHand: number) => call<void>('PUT', `/v1/staff/stores/${slug}/stock/${set}`, { onHand }),
  setPrice: (slug: string, set: string, priceMinor: number) => call<void>('PUT', `/v1/staff/stores/${slug}/price/${set}`, { priceMinor, currency: 'USD' }),
};
export const errText = (e: unknown) => {
  const c = e instanceof ApiError ? e.code : 'UNEXPECTED';
  return ({ UNAUTHORIZED: 'Email, password or code is incorrect, or your session ended.', RATE_LIMITED: 'Too many attempts. Wait a few minutes.', BRANCH_FORBIDDEN: 'You don’t have access to this branch.', INVALID_TRANSITION: 'Someone already changed this reservation. Refresh.', FORBIDDEN: 'That code doesn’t match, or you don’t have permission.', SET_UNKNOWN: 'Unknown set number.', VALIDATION: 'Check the values and try again.' } as Record<string, string>)[c] ?? 'Something went wrong. Try again.';
};
