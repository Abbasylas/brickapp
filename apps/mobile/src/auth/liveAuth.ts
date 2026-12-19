import { AuthError, type AuthClient, type AuthErrorCode, type Member } from './types';

export function makeLiveAuth(base: string): AuthClient {
  async function call<T>(method: string, path: string, opts: { body?: unknown; token?: string } = {}): Promise<T> {
    let res: Response;
    try { res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}) }, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) }); }
    catch { throw new AuthError('OFFLINE'); }
    if (res.status === 204) return undefined as T;
    const json = (await res.json().catch(() => null)) as { error?: { code?: string; details?: Record<string, unknown> } } | null;
    if (res.ok) return json as T;
    const code = (json?.error?.code ?? 'UNEXPECTED') as AuthErrorCode;
    throw new AuthError(res.status === 503 ? 'AUTH_TEMPORARILY_UNAVAILABLE' : code, json?.error?.details ?? {});
  }
  return {
    start: (phone, deviceId) => call('POST', '/v1/auth/start', { body: { phone, deviceId } }),
    verify: (challengeId, code, deviceId) => call('POST', '/v1/auth/verify', { body: { challengeId, code, deviceId } }),
    refresh: (refreshToken) => call('POST', '/v1/auth/refresh', { body: { refreshToken } }),
    logout: (t, refreshToken) => call('POST', '/v1/auth/logout', { token: t, body: { refreshToken } }),
    me: (t) => call<Member>('GET', '/v1/me', { token: t }),
    updateMe: (t, body) => call<Member>('PATCH', '/v1/me', { token: t, body }),
    deleteAccount: (t) => call('DELETE', '/v1/me', { token: t }),
    mergeWishes: (t, sets) => call('POST', '/v1/me/wishes/merge', { token: t, body: { sets } }),
  };
}
