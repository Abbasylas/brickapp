import { ClientError, type DataClient } from './types';

/** Live client. `base` comes from EXPO_PUBLIC_API_URL (a public URL, never a secret). */
export function makeApiClient(base: string): DataClient {
  async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
    let res: Response;
    try { res = await fetch(base + path, { signal, headers: { accept: 'application/json' } }); }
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
    lookupBySet: (store, set, signal) => get(`/v1/lookup?store=${encodeURIComponent(store)}&set=${encodeURIComponent(set)}`, signal),
  };
}
