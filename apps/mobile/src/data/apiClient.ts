import { ClientError, type DataClient } from './types';

/** Live client. `base` comes from EXPO_PUBLIC_API_URL (a public URL, never a secret). */
export function makeApiClient(base: string): DataClient {
  async function get<T>(path: string, signal?: AbortSignal, body?: unknown): Promise<T> {
    let res: Response;
    try { res = await fetch(base + path, { signal, method: body ? 'POST' : 'GET', headers: { accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); }
    catch (e) { if ((e as Error).name === 'AbortError') throw e; throw new ClientError('OFFLINE'); }
    if (res.ok) return (await res.json()) as T;
    const code = ((await res.json().catch(() => null)) as { error?: { code?: string } } | null)?.error?.code;
    if (res.status === 404 && (code === 'BARCODE_UNKNOWN' || code === 'SET_UNKNOWN')) throw new ClientError(code);
    if (res.status === 422) throw new ClientError('INVALID_GTIN');
    if (res.status === 503) throw new ClientError('PRICE_AUTHORITY_UNAVAILABLE');
    throw new ClientError('UNEXPECTED');
  }
  return {
    async stores() { return (await get<{ items: { slug: string; name: string }[] }>('/v1/stores')).items; },
    lookupByGtin: (store, gtin, signal) => get(`/v1/lookup?store=${encodeURIComponent(store)}&gtin=${encodeURIComponent(gtin)}`, signal),
    search: (p, signal) => {
      const q = new URLSearchParams({ store: p.store, limit: '50' });
      if (p.q) q.set('q', p.q); if (p.theme) q.set('theme', p.theme); if (p.maxPriceMinor) q.set('maxPriceMinor', String(p.maxPriceMinor));
      if (p.available) q.set('available', 'true'); if (p.sort) q.set('sort', p.sort);
      return get(`/v1/sets?${q}`, signal);
    },
    quote: (store, lines, signal) => get('/v1/quotes', signal, { store, lines }),
    lookupBySet: (store, set, signal) => get(`/v1/lookup?store=${encodeURIComponent(store)}&set=${encodeURIComponent(set)}`, signal),
  };
}
