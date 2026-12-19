import { useSession } from './session';
import { safeReturnTo } from './returnTo';

/** Sends a guest to join with the route to come back to. Never auto-submits the interrupted action. */
export function requireMember(router: { push: (h: { pathname: string; params?: Record<string, string> }) => void }, returnTo: string, intent?: string): boolean {
  if (useSession.getState().status === 'member') return true;
  router.push({ pathname: '/join', params: { returnTo: safeReturnTo(returnTo), ...(intent ? { intent } : {}) } });
  return false;
}
