import { useSession } from '../auth/session';

export class MemberApiError extends Error { constructor(public status: number, public code: string, public details: Record<string, unknown> = {}) { super(code); } }
const BASE = process.env.EXPO_PUBLIC_API_URL;
export const memberApiAvailable = !!BASE;

/** Authenticated call for signed-in members. One refresh-and-retry on 401. */
export async function memberCall<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (!BASE) throw new MemberApiError(0, 'NO_API');
  const go = async (token: string) => {
    let res: Response;
    try { res = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: body === undefined ? undefined : JSON.stringify(body) }); }
    catch { throw new MemberApiError(0, 'OFFLINE'); }
    return res;
  };
  let res = await go(await useSession.getState().getAccess());
  if (res.status === 401) { useSession.setState({ access: null }); res = await go(await useSession.getState().getAccess()); }
  if (res.status === 204) return undefined as T;
  const j = (await res.json().catch(() => null)) as { error?: { code?: string; details?: Record<string, unknown> } } | null;
  if (!res.ok) throw new MemberApiError(res.status, j?.error?.code ?? 'UNEXPECTED', j?.error?.details ?? {});
  return j as T;
}
