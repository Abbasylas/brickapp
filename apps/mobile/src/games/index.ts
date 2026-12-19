import { usingDevAuth } from '../auth';
import { useSession } from '../auth/session';
import { makeLiveHunt, makeLiveMatch, fetchProgress } from './live';
import { makeLocalHunt, makeLocalMatch } from './local';
import type { HuntDriver, MatchDriver, Progress } from './types';

/** Members with a real server session get the authoritative driver (XP). Guests, offline and dev builds play local practice. */
export const matchDriver = (): { driver: MatchDriver; practice: boolean } => {
  const member = useSession.getState().status === 'member';
  return member && !usingDevAuth ? { driver: makeLiveMatch(), practice: false } : { driver: makeLocalMatch(true), practice: true };
};
export const huntDriver = (store: string): { driver: HuntDriver | null; practice: boolean } => {
  if (usingDevAuth) return { driver: makeLocalHunt(), practice: true };
  return useSession.getState().status === 'member' ? { driver: makeLiveHunt(store), practice: false } : { driver: null, practice: false };
};
export async function loadProgress(): Promise<Progress | null> {
  if (usingDevAuth || useSession.getState().status !== 'member') return null;
  return fetchProgress().catch(() => null);
}
export * from './types';
