import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { boot, type Ctx } from './helpers.js';
import { SessionService } from '../src/auth/session.service.js';
import { uuidv7 } from '../src/common/crypto.js';
import { IllegalMove, applyMatch, levelFor, matchLayout, newMatchState } from '../src/games/engine.js';
import { beirutDayKey } from '../src/common/clock.js';

describe('match engine (pure)', () => {
  it('daily layout is deterministic per day, differs between days, has six pairs', () => {
    expect(matchLayout('daily:2026-12-19')).toEqual(matchLayout('daily:2026-12-19'));
    expect(matchLayout('daily:2026-12-19')).not.toEqual(matchLayout('daily:2026-12-20'));
    const l = matchLayout('x'); expect(l).toHaveLength(12);
    for (const s of new Set(l)) expect(l.filter((x) => x === s)).toHaveLength(2);
  });
  it('ignores double taps and locks input on a mismatch until Continue', () => {
    const layout = ['a', 'b', 'a', 'b'];
    let s = applyMatch(layout, newMatchState(), { type: 'flip', index: 0 });
    expect(() => applyMatch(layout, s, { type: 'flip', index: 0 })).toThrow(IllegalMove);
    s = applyMatch(layout, s, { type: 'flip', index: 1 });
    expect(s.awaitingContinue).toBe(true);
    expect(() => applyMatch(layout, s, { type: 'flip', index: 2 })).toThrow(IllegalMove);
    s = applyMatch(layout, s, { type: 'continue' });
    expect(s.open).toEqual([]);
    expect(() => applyMatch(layout, s, { type: 'continue' })).toThrow(IllegalMove);
  });
  it('levels use 0/100/250/500 and progress is within the level', () => {
    expect(levelFor(0).level).toBe(1); expect(levelFor(99).level).toBe(1); expect(levelFor(100).level).toBe(2);
    expect(levelFor(340)).toMatchObject({ level: 3, floor: 250, nextAt: 500 });
    expect(levelFor(340).progress).toBeCloseTo(0.36);
    expect(levelFor(900)).toMatchObject({ level: 4, nextAt: null, progress: 1 });
  });
  it('Beirut day key follows local midnight, including the DST switch', () => {
    expect(beirutDayKey(new Date('2026-12-19T21:59:00Z'))).toBe('2026-12-19'); // 23:59 UTC+2
    expect(beirutDayKey(new Date('2026-12-19T22:00:00Z'))).toBe('2026-12-20');
    expect(beirutDayKey(new Date('2026-06-19T20:59:00Z'))).toBe('2026-06-19'); // 23:59 UTC+3
    expect(beirutDayKey(new Date('2026-06-19T21:00:00Z'))).toBe('2026-06-20');
  });
});

let c: Ctx, sessions: SessionService, n = 0;
async function member() {
  const id = uuidv7();
  await c.db.member.create({ data: { id, phoneLookup: String(++n + 5000).padStart(64, '0'), phoneEnc: 'x', phoneLast2: '00', verifiedAt: c.clock.now() } });
  return { id, token: await sessions.signAccess(id) };
}
const xp = async (id: string) => (await c.db.xpLedger.aggregate({ where: { memberId: id }, _sum: { amount: true } }))._sum.amount ?? 0;

/** Plays a whole board by reading the hidden layout from the DB (what a perfect player would learn). */
async function solve(token: string, sessionId: string) {
  const row = await c.db.gameSession.findUniqueOrThrow({ where: { id: sessionId } });
  const layout = row.layoutJson as string[];
  const seen = new Map<string, number>(); let seq = row.lastSeq, last: { status: number; body: any } | undefined;
  for (let i = 0; i < layout.length; i++) {
    const sym = layout[i]!;
    if (seen.has(sym)) { for (const idx of [seen.get(sym)!, i]) last = await c.call('POST', `/v1/games/sessions/${sessionId}/events`, { token, body: { seq: ++seq, move: { type: 'flip', index: idx } } }); }
  }
  // remaining pairs (both tiles unseen until now are handled by the loop above only when second is reached)
  return last!;
}

describe('games', () => {
  beforeAll(async () => { c = await boot(); sessions = c.app.get(SessionService); });
  afterAll(async () => { await c.close(); });
  beforeEach(async () => { await c.reset(); });

  it('match: first completion of the day awards 20 XP and the first-match badge; the next play is practice', async () => {
    const m = await member();
    const s = await c.call('POST', '/v1/games/sessions', { token: m.token, body: { game: 'match' } });
    expect(s.status).toBe(201); expect(s.body.xpEligible).toBe(true);
    expect(JSON.stringify(s.body)).not.toMatch(/jeep|dragon/); // nothing revealed up front
    const done = await solveAll(m.token, s.body.sessionId);
    expect(done.body.status).toBe('complete'); expect(done.body.awards).toEqual({ xp: 20, badges: ['first-match'] });
    expect(await xp(m.id)).toBe(20);
    const p = await c.call('POST', '/v1/games/sessions', { token: m.token, body: { game: 'match' } });
    expect(p.body.xpEligible).toBe(false);
    const done2 = await solveAll(m.token, p.body.sessionId);
    expect(done2.body.awards).toEqual({ xp: 0, badges: [] });
    expect(await xp(m.id)).toBe(20);
    expect((await c.call('GET', '/v1/me/progress', { token: m.token })).body).toMatchObject({ xp: 20, level: 1, badges: ['first-match'] });
  });

  it('match: seq conflicts, resends and illegal moves', async () => {
    const m = await member();
    const s = (await c.call('POST', '/v1/games/sessions', { token: m.token, body: { game: 'match' } })).body.sessionId;
    const ev = (seq: number, move: object) => c.call('POST', `/v1/games/sessions/${s}/events`, { token: m.token, body: { seq, move } });
    expect((await ev(1, { type: 'flip', index: 0 })).status).toBe(200);
    expect((await ev(1, { type: 'flip', index: 0 })).status).toBe(200); // identical resend: no double apply
    expect((await ev(1, { type: 'flip', index: 5 })).status).toBe(409);
    expect((await ev(3, { type: 'flip', index: 5 })).status).toBe(409);
    const dup = await ev(2, { type: 'flip', index: 0 });
    expect(dup.status).toBe(422); expect(dup.body.error.code).toBe('ILLEGAL_MOVE');
    expect((await ev(2, { type: 'flip', index: 99 })).status).toBe(422);
    const other = await member();
    expect((await c.call('POST', `/v1/games/sessions/${s}/events`, { token: other.token, body: { seq: 2, move: { type: 'flip', index: 3 } } })).status).toBe(404);
  });

  it('the daily board is the same for everyone that day; reopening resumes the active game', async () => {
    const a = await member(), b = await member();
    const sa = (await c.call('POST', '/v1/games/sessions', { token: a.token, body: { game: 'match' } })).body.sessionId;
    const sb = (await c.call('POST', '/v1/games/sessions', { token: b.token, body: { game: 'match' } })).body.sessionId;
    const la = (await c.db.gameSession.findUniqueOrThrow({ where: { id: sa } })).layoutJson, lb = (await c.db.gameSession.findUniqueOrThrow({ where: { id: sb } })).layoutJson;
    expect(la).toEqual(lb);
    expect((await c.call('POST', '/v1/games/sessions', { token: a.token, body: { game: 'match' } })).body.sessionId).toBe(sa);
  });

  it('hunt: wrong answers do not advance; finishing awards 30 XP once per campaign plus badges', async () => {
    const m = await member();
    const s = await c.call('POST', '/v1/games/sessions', { token: m.token, body: { game: 'hunt', store: 'dbayeh' } });
    expect(s.status).toBe(201); expect(s.body.clue.number).toBe(1); expect(JSON.stringify(s.body)).not.toMatch(/targetSetId/);
    const camp = await c.db.campaign.findFirstOrThrow({ include: { clues: { orderBy: { sequence: 'asc' }, include: { target: true } } } });
    let seq = 0;
    const ans = (body: object) => c.call('POST', `/v1/games/sessions/${s.body.sessionId}/events`, { token: m.token, body: { seq: ++seq, move: { type: 'answer', ...body } } });
    const wrong = await ans({ set: camp.clues.find((x) => x.sequence !== 1)!.target.setNumber });
    expect(wrong.body.correct).toBe(false); expect(wrong.body.found).toBe(0);
    const bad = await ans({ gtin: '2000000422276' }); // bad check digit
    expect(bad.status).toBe(422);
    seq--; // a rejected move doesn't consume its sequence number
    let last = wrong;
    for (const cl of camp.clues) last = await ans({ set: cl.target.setNumber });
    expect(last.body.status).toBe('complete'); expect(last.body.awards.xp).toBe(30);
    expect(last.body.awards.badges).toContain('full-hunt');
    expect(await xp(m.id)).toBe(30);
    // starting again returns the finished session: no second award
    const again = await c.call('POST', '/v1/games/sessions', { token: m.token, body: { game: 'hunt', store: 'dbayeh' } });
    expect(again.body.sessionId).toBe(s.body.sessionId); expect(again.body.status).toBe('complete');
    expect(await xp(m.id)).toBe(30);
  });

  it('hunt: NO_CAMPAIGN and HUNT_PAUSED', async () => {
    const m = await member();
    const none = await c.call('POST', '/v1/games/sessions', { token: m.token, body: { game: 'hunt', store: 'verdun' } });
    expect(none.status).toBe(404); expect(none.body.error.code).toBe('NO_CAMPAIGN');
    await c.db.store.update({ where: { slug: 'dbayeh' }, data: { huntEnabled: false } });
    const paused = await c.call('POST', '/v1/games/sessions', { token: m.token, body: { game: 'hunt', store: 'dbayeh' } });
    expect(paused.status).toBe(409); expect(paused.body.error.code).toBe('HUNT_PAUSED');
  });

  it('XP rows are unique per member+key (database-enforced)', async () => {
    const m = await member();
    await c.db.xpLedger.create({ data: { id: uuidv7(), memberId: m.id, awardKey: 'x:1', amount: 5 } });
    await expect(c.db.xpLedger.create({ data: { id: uuidv7(), memberId: m.id, awardKey: 'x:1', amount: 5 } })).rejects.toThrow();
  });
});

/** Solve the board from the hidden layout: flip both tiles of each pair in turn. */
async function solveAll(token: string, sessionId: string) {
  const row = await c.db.gameSession.findUniqueOrThrow({ where: { id: sessionId } });
  const layout = row.layoutJson as string[];
  let seq = row.lastSeq, last!: { status: number; body: any };
  for (const sym of new Set(layout)) {
    const [a, b] = layout.flatMap((s, i) => (s === sym ? [i] : []));
    for (const idx of [a!, b!]) last = await c.call('POST', `/v1/games/sessions/${sessionId}/events`, { token, body: { seq: ++seq, move: { type: 'flip', index: idx } } });
  }
  return last;
}
void solve;
