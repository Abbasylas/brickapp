import { applyMatch, matchComplete, matchLayout, newMatchState, IllegalMove, DEMO_SETS, normalizeGtin, type MatchState } from '@brick/contracts';
import type { HuntDriver, HuntView, MatchDriver, MatchView } from './types';

/** Calendar day in Asia/Beirut (handles DST). */
export const beirutDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Beirut', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

/**
 * On-device practice. Same reducer as the server, but no XP: only a server-issued session can award XP.
 * `daily` uses the shared Beirut-day board; otherwise a fresh shuffle.
 */
export function makeLocalMatch(daily: boolean): MatchDriver {
  const seed = daily ? `daily:${beirutDay()}` : `practice:${Math.random()}`; const layout = matchLayout(seed); let st: MatchState = newMatchState();
  const view = (): MatchView => ({ sessionId: 'local', status: matchComplete(layout, st) ? 'complete' : 'active', moves: st.moves, awaitingContinue: st.awaitingContinue, xpEligible: false,
    faceUp: [...st.matched, ...st.open].map((i) => ({ index: i, symbol: layout[i]!, matched: st.matched.includes(i) })) });
  const apply = async (m: Parameters<typeof applyMatch>[2]) => { try { st = applyMatch(layout, st, m); } catch (e) { if (!(e instanceof IllegalMove)) throw e; } return view(); }; // illegal taps are ignored, not errors
  return { start: async () => view(), flip: (index) => apply({ type: 'flip', index }), next: () => apply({ type: 'continue' }) };
}

const CLUES = [
  { text: 'Find the set with a turquoise 4×4 off-roader.', hint: 'Look in the Technic aisle.', set: '42227' },
  { text: 'Something golden and framed, painted in bricks.', hint: 'Art, near the wall.', set: '31215' },
  { text: 'A green dragon curls round a pagoda.', hint: 'NINJAGO shelf.', set: '71847' },
];
/** DEV ONLY (fixtures): a three-clue hunt so the flow can be seen without a server. No XP. */
export function makeLocalHunt(): HuntDriver {
  let i = 0;
  const view = (correct?: boolean): HuntView => ({ sessionId: 'local', status: i >= CLUES.length ? 'complete' : 'active', total: CLUES.length, found: i, clue: i < CLUES.length ? { number: i + 1, text: CLUES[i]!.text, hint: CLUES[i]!.hint } : null, ...(correct === undefined ? {} : { correct }) });
  return {
    start: async () => view(),
    async answer(a) {
      const set = a.set ?? (a.gtin ? DEMO_SETS.find((d) => { const g = normalizeGtin(a.gtin!); const h = normalizeGtin(d.gtin13); return g.ok && h.ok && g.gtin14 === h.gtin14; })?.set : undefined);
      if (set && set === CLUES[i]?.set) { i++; return view(true); }
      return view(false);
    },
  };
}
