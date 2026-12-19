import { describe, expect, it } from 'vitest';
import { makeLocalHunt, makeLocalMatch, beirutDay } from '../src/games/local';
import { matchLayout } from '@brick/contracts';

describe('local practice (same reducer as the server)', () => {
  it('daily board matches the shared seed, and a perfect player finishes with no XP', async () => {
    const m = makeLocalMatch(true); let v = await m.start(); expect(v.xpEligible).toBe(false);
    const layout = matchLayout(`daily:${beirutDay()}`);
    for (const sym of new Set(layout)) { const [a, b] = layout.flatMap((s, i) => (s === sym ? [i] : [])); v = await m.flip(a!); v = await m.flip(b!); }
    expect(v.status).toBe('complete'); expect(v.awards).toBeUndefined();
  });
  it('ignores double taps, locks on mismatch until continue', async () => {
    const m = makeLocalMatch(true); await m.start(); const layout = matchLayout(`daily:${beirutDay()}`);
    let v = await m.flip(0); const again = await m.flip(0); expect(again.faceUp).toHaveLength(1);
    const other = layout.findIndex((s, i) => i > 0 && s !== layout[0]); v = await m.flip(other);
    expect(v.awaitingContinue).toBe(true); expect((await m.flip(5)).faceUp).toHaveLength(2); // locked
    v = await m.next(); expect(v.faceUp).toHaveLength(0);
  });
  it('hunt: wrong answer does not advance; right ones complete it', async () => {
    const h = makeLocalHunt(); let v = await h.start(); expect(v.clue?.number).toBe(1);
    v = await h.answer({ set: '99999' }); expect(v).toMatchObject({ correct: false, found: 0 });
    for (const s of ['42227', '31215', '71847']) v = await h.answer({ set: s });
    expect(v.status).toBe('complete');
  });
});
