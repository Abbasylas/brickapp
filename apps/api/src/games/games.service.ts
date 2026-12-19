import { Inject, Injectable } from '@nestjs/common';
import { normalizeGtin } from '@brick/contracts';
import { PrismaService } from '../db/prisma.service.js';
import { CLOCK, type Clock, beirutDayKey } from '../common/clock.js';
import { AppError } from '../common/errors.js';
import { uuidv7 } from '../common/crypto.js';
import { IllegalMove, SYMBOLS, XP_DAILY_MATCH, XP_HUNT, applyMatch, levelFor, matchComplete, matchLayout, newMatchState, type MatchMove, type MatchState } from './engine.js';
import type { Prisma } from '../generated/prisma/client.js';

type Tx = Prisma.TransactionClient;
type HuntState = { index: number; found: number[] };
const dayDate = (key: string) => new Date(key + 'T00:00:00Z');

@Injectable()
export class GamesService {
  constructor(@Inject(PrismaService) private db: PrismaService, @Inject(CLOCK) private clock: Clock) {}

  // ------------------------------------------------------------ progress
  async progress(memberId: string) {
    const [sum, badges] = await Promise.all([
      this.db.xpLedger.aggregate({ where: { memberId }, _sum: { amount: true } }),
      this.db.memberBadge.findMany({ where: { memberId }, orderBy: { awardedAt: 'asc' } }),
    ]);
    const xp = sum._sum.amount ?? 0, l = levelFor(xp);
    return { xp, level: l.level, levelStartXp: l.floor, nextLevelXp: l.nextAt, levelProgress: l.progress, badges: badges.map((b) => b.badgeKey) };
  }

  /** One award per key, ever (unique member+key). Returns the amount actually granted. */
  private async award(tx: Tx, memberId: string, key: string, amount: number, sessionId: string) {
    const r = await tx.xpLedger.createMany({ data: [{ id: uuidv7(), memberId, awardKey: key, amount, sessionId, createdAt: this.clock.now() }], skipDuplicates: true });
    return r.count === 1 ? amount : 0;
  }
  private async badge(tx: Tx, memberId: string, key: string) {
    const r = await tx.memberBadge.createMany({ data: [{ memberId, badgeKey: key, awardedAt: this.clock.now() }], skipDuplicates: true });
    return r.count === 1 ? [key] : [];
  }

  // ------------------------------------------------------------ sessions
  async start(memberId: string, game: 'match' | 'hunt', storeSlug?: string) {
    return game === 'match' ? this.startMatch(memberId) : this.startHunt(memberId, storeSlug);
  }

  private async startMatch(memberId: string) {
    const day = beirutDayKey(this.clock.now());
    const existing = await this.db.gameSession.findFirst({ where: { memberId, game: 'match', status: 'active' }, orderBy: { createdAt: 'desc' } });
    if (existing) return this.matchView(existing);
    const done = await this.db.xpLedger.findUnique({ where: { memberId_awardKey: { memberId, awardKey: `match:${day}` } } });
    const completedToday = !!done || (await this.db.gameSession.count({ where: { memberId, game: 'match', dayKey: dayDate(day), status: 'complete' } })) > 0;
    const id = uuidv7();
    // The daily board is shared by everyone; practice boards are private shuffles.
    const layout = matchLayout(completedToday ? `practice:${id}` : `daily:${day}`);
    const row = await this.db.gameSession.create({ data: { id, memberId, game: 'match', dayKey: dayDate(day), layoutJson: layout, stateJson: { ...newMatchState(), xpEligible: !completedToday }, createdAt: this.clock.now() } });
    return this.matchView(row);
  }

  private matchView(row: { id: string; layoutJson: unknown; stateJson: unknown; status: string; lastSeq: number }, awards?: { xp: number; badges: string[] }) {
    const layout = row.layoutJson as string[], st = row.stateJson as MatchState & { xpEligible: boolean };
    // Only face-up tiles reveal their symbol; the rest of the board never leaves the server.
    const up = [...st.matched, ...st.open];
    return {
      sessionId: row.id, game: 'match' as const, status: row.status, seq: row.lastSeq, tiles: layout.length, xpEligible: st.xpEligible,
      moves: st.moves, awaitingContinue: st.awaitingContinue, faceUp: up.map((i) => ({ index: i, symbol: layout[i]!, matched: st.matched.includes(i) })),
      ...(awards ? { awards } : {}),
    };
  }

  private async startHunt(memberId: string, storeSlug?: string) {
    if (!storeSlug) throw new AppError(400, 'VALIDATION', 'store is required for Shelf Hunt.');
    const store = await this.db.store.findUnique({ where: { slug: storeSlug } });
    if (!store) throw new AppError(404, 'NOT_FOUND', 'Unknown store.');
    if (!store.huntEnabled) throw new AppError(409, 'HUNT_PAUSED', 'Shelf Hunt is paused at this store.');
    const today = dayDate(beirutDayKey(this.clock.now()));
    const camp = await this.db.campaign.findFirst({ where: { storeId: store.id, status: 'active', startsOn: { lte: today }, endsOn: { gte: today }, clues: { some: { active: true } } }, orderBy: { startsOn: 'desc' } });
    if (!camp) throw new AppError(404, 'NO_CAMPAIGN', 'There’s no hunt running at this store right now.');
    const existing = await this.db.gameSession.findFirst({ where: { memberId, game: 'hunt', campaignId: camp.id }, orderBy: { createdAt: 'desc' } });
    if (existing) return this.huntView(existing);
    const clues = await this.db.clue.findMany({ where: { campaignId: camp.id, active: true }, orderBy: { sequence: 'asc' }, select: { id: true } });
    const row = await this.db.gameSession.create({ data: { id: uuidv7(), memberId, game: 'hunt', dayKey: today, campaignId: camp.id, storeId: store.id, layoutJson: clues.map((c) => c.id), stateJson: { index: 0, found: [] } satisfies HuntState, createdAt: this.clock.now() } });
    return this.huntView(row);
  }

  private async huntView(row: { id: string; layoutJson: unknown; stateJson: unknown; status: string; lastSeq: number }, extra?: Record<string, unknown>) {
    const ids = row.layoutJson as string[], st = row.stateJson as HuntState;
    const cur = row.status === 'active' ? await this.db.clue.findUnique({ where: { id: ids[st.index]! } }) : null;
    return {
      sessionId: row.id, game: 'hunt' as const, status: row.status, seq: row.lastSeq, total: ids.length, found: st.found.length,
      clue: cur ? { number: st.index + 1, text: cur.text, hint: cur.hint } : null, // the target set is never sent
      ...extra,
    };
  }

  // ------------------------------------------------------------ events
  async event(memberId: string, sessionId: string, seq: number, move: unknown) {
    return this.db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM game_sessions WHERE id = ${sessionId} AND memberId = ${memberId} FOR UPDATE`;
      if (rows.length === 0) throw new AppError(404, 'NOT_FOUND', 'Game not found.');
      const s = await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId } });
      if (seq !== s.lastSeq + 1) {
        // A resend of the last event is answered with the current state; anything else is a conflict.
        const prior = await tx.gameEvent.findUnique({ where: { sessionId_seq: { sessionId, seq } } });
        if (prior && JSON.stringify(prior.payloadJson) === JSON.stringify(move)) return s.game === 'match' ? this.matchView(s) : this.huntView(s);
        throw new AppError(409, 'SEQ_CONFLICT', 'Out of sync. Reload the game.', { expectedSeq: s.lastSeq + 1 });
      }
      if (s.status !== 'active') throw new AppError(422, 'ILLEGAL_MOVE', 'This game is already finished.');
      return s.game === 'match' ? this.matchEvent(tx, s, seq, move) : this.huntEvent(tx, s, seq, move);
    });
  }

  private async matchEvent(tx: Tx, s: { id: string; memberId: string; dayKey: Date; layoutJson: unknown; stateJson: unknown }, seq: number, move: unknown) {
    const layout = s.layoutJson as string[], st = s.stateJson as MatchState & { xpEligible: boolean };
    let next: MatchState;
    try { next = applyMatch(layout, st, move as MatchMove); } catch (e) { if (e instanceof IllegalMove) throw new AppError(422, 'ILLEGAL_MOVE', e.message); throw e; }
    const done = matchComplete(layout, next);
    const awards = { xp: 0, badges: [] as string[] };
    if (done) {
      awards.badges = await this.badge(tx, s.memberId, 'first-match');
      // Only the first verified completion of the Beirut day counts; replays are practice.
      if (st.xpEligible && beirutDayKey(this.clock.now()) === beirutDayKey(s.dayKey)) awards.xp = await this.award(tx, s.memberId, `match:${beirutDayKey(s.dayKey)}`, XP_DAILY_MATCH, s.id);
    }
    const row = await tx.gameSession.update({ where: { id: s.id }, data: { stateJson: { ...next, xpEligible: st.xpEligible }, lastSeq: seq, status: done ? 'complete' : 'active' } });
    await tx.gameEvent.create({ data: { sessionId: s.id, seq, payloadJson: move as object, createdAt: this.clock.now() } });
    return this.matchView(row, done ? awards : undefined);
  }

  private async huntEvent(tx: Tx, s: { id: string; memberId: string; campaignId: string | null; layoutJson: unknown; stateJson: unknown }, seq: number, move: unknown) {
    const m = move as { type?: string; gtin?: string; set?: string };
    if (m?.type !== 'answer' || (!m.gtin && !m.set)) throw new AppError(422, 'ILLEGAL_MOVE', 'Scan or enter the set you found.');
    const ids = s.layoutJson as string[], st = s.stateJson as HuntState;
    const clue = await tx.clue.findUniqueOrThrow({ where: { id: ids[st.index]! } });
    let setId: string | null = null;
    if (m.gtin) {
      const g = normalizeGtin(m.gtin);
      if (!g.ok) throw new AppError(422, 'INVALID_GTIN', 'That barcode doesn’t look right. Try again.');
      setId = (await tx.barcode.findUnique({ where: { gtin14: g.gtin14 } }))?.setId ?? null;
    } else setId = (await tx.productSet.findUnique({ where: { setNumber: m.set! } }))?.id ?? null;
    const correct = setId === clue.targetSetId;
    const awards = { xp: 0, badges: [] as string[] };
    let next = st, status = 'active';
    if (correct) {
      next = { index: st.index + 1, found: [...st.found, st.index] };
      awards.badges.push(...(await this.badge(tx, s.memberId, 'first-clue')));
      if (next.index >= ids.length) {
        status = 'complete';
        awards.badges.push(...(await this.badge(tx, s.memberId, 'full-hunt')));
        awards.xp = await this.award(tx, s.memberId, `hunt:${s.campaignId}`, XP_HUNT, s.id); // once per campaign
      }
    }
    const row = await tx.gameSession.update({ where: { id: s.id }, data: { stateJson: next, lastSeq: seq, status } });
    await tx.gameEvent.create({ data: { sessionId: s.id, seq, payloadJson: move as object, createdAt: this.clock.now() } });
    return this.huntView(row, { correct, awards });
  }
}
export { SYMBOLS };
