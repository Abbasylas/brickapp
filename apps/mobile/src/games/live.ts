import { memberCall } from '../member/api';
import type { HuntDriver, HuntView, MatchDriver, MatchView, Progress } from './types';

type RawMatch = { sessionId: string; status: string; moves: number; awaitingContinue: boolean; xpEligible: boolean; faceUp: MatchView['faceUp']; seq: number; awards?: MatchView['awards'] };
const toMatch = (r: RawMatch): MatchView => ({ sessionId: r.sessionId, status: r.status === 'complete' ? 'complete' : 'active', moves: r.moves, awaitingContinue: r.awaitingContinue, xpEligible: r.xpEligible, faceUp: r.faceUp, awards: r.awards });

export function makeLiveMatch(): MatchDriver {
  let id = '', seq = 0;
  const ev = async (move: object): Promise<MatchView> => {
    try { const r = await memberCall<RawMatch>('POST', `/v1/games/sessions/${id}/events`, { seq: seq + 1, move }); seq = r.seq; return toMatch(r); }
    catch (e) { if ((e as { code?: string }).code === 'SEQ_CONFLICT') { const v = await start(); return v; } throw e; } // out of sync: resume the server's state
  };
  const start = async () => { const r = await memberCall<RawMatch>('POST', '/v1/games/sessions', { game: 'match' }); id = r.sessionId; seq = r.seq; return toMatch(r); };
  return { start, flip: (index) => ev({ type: 'flip', index }), next: () => ev({ type: 'continue' }) };
}

type RawHunt = Omit<HuntView, 'status'> & { status: string; seq: number };
export function makeLiveHunt(store: string): HuntDriver {
  let id = '', seq = 0;
  const conv = (r: RawHunt): HuntView => ({ ...r, status: r.status === 'complete' ? 'complete' : 'active' });
  return {
    async start() { const r = await memberCall<RawHunt>('POST', '/v1/games/sessions', { game: 'hunt', store }); id = r.sessionId; seq = r.seq; return conv(r); },
    async answer(a) { const r = await memberCall<RawHunt>('POST', `/v1/games/sessions/${id}/events`, { seq: seq + 1, move: { type: 'answer', ...a } }); seq = r.seq; return conv(r); },
  };
}
export const fetchProgress = () => memberCall<Progress>('GET', '/v1/me/progress');
