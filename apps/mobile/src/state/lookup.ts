import { useEffect, useState, useCallback } from 'react';
import { client, ClientError, type LookupResult } from '../data';

export type LookupState = { status: 'loading' } | { status: 'ok'; data: LookupResult } | { status: 'error'; code: ClientError['code'] };
/** Runs a lookup, cancels it when inputs change or the screen unmounts (so changing branch can't show a stale answer). */
export function useLookup(mode: 'gtin' | 'set', value: string | undefined, store: string | null) {
  const [state, setState] = useState<LookupState>({ status: 'loading' });
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!value || !store) return;
    const ac = new AbortController(); setState({ status: 'loading' });
    (mode === 'gtin' ? client.lookupByGtin(store, value, ac.signal) : client.lookupBySet(store, value, ac.signal))
      .then((data) => !ac.signal.aborted && setState({ status: 'ok', data }))
      .catch((e: unknown) => { if (ac.signal.aborted || (e as Error).name === 'AbortError') return; setState({ status: 'error', code: e instanceof ClientError ? e.code : 'UNEXPECTED' }); });
    return () => ac.abort();
  }, [mode, value, store, nonce]);
  return { state, retry: useCallback(() => setNonce((n) => n + 1), []) };
}
