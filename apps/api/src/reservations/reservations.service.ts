import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../db/prisma.service.js';
import { CONFIG, type Config } from '../config.js';
import { CLOCK, type Clock } from '../common/clock.js';
import { AppError } from '../common/errors.js';
import { decrypt, encrypt, pickupCode, safeEqual, sha256, uuidv7 } from '../common/crypto.js';
import { buildBranchView } from '../catalog/branch-view.js';
import { PUSH, type PushAdapter } from '../adapters/push.js';

export type Status = 'pending' | 'ready' | 'declined' | 'cancelled' | 'collected' | 'expired';
type Tx = Prisma.TransactionClient;
type Actor = { type: 'member' | 'staff' | 'system'; id?: string };

const REF_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const newRef = () => 'BS-' + Array.from({ length: 5 }, () => REF_ALPHABET[Math.floor(Math.random() * REF_ALPHABET.length)]).join('');

@Injectable()
export class ReservationsService {
  constructor(
    @Inject(PrismaService) private db: PrismaService, @Inject(CONFIG) private cfg: Config,
    @Inject(CLOCK) private clock: Clock, @Inject(PUSH) private push: PushAdapter,
  ) {}

  // ---------------------------------------------------------------- create
  async create(memberId: string, input: { store: string; lines: { set: string; quantity: number; offerVersion: number }[]; requestKey: string }) {
    const store = await this.db.store.findUnique({ where: { slug: input.store } });
    if (!store) throw new AppError(404, 'NOT_FOUND', 'Unknown store.');
    if (!store.reservationsEnabled) throw new AppError(403, 'RESERVATIONS_UNAVAILABLE', 'Reservations aren’t available at this store yet.');
    const merged = new Map<string, { quantity: number; offerVersion: number }>();
    for (const l of input.lines) { // one line per set
      const prev = merged.get(l.set);
      if (prev && prev.offerVersion !== l.offerVersion) throw new AppError(400, 'VALIDATION', 'Conflicting offer versions for the same set.');
      merged.set(l.set, { quantity: (prev?.quantity ?? 0) + l.quantity, offerVersion: l.offerVersion });
    }
    for (const [set, v] of merged) if (v.quantity > 3) throw new AppError(400, 'VALIDATION', 'Maximum 3 per set.', { set });
    const requestHash = sha256(JSON.stringify({ s: input.store, l: [...merged].sort(([a], [b]) => a.localeCompare(b)) }));

    const replay = await this.findByKey(memberId, input.requestKey, requestHash);
    if (replay) return { ...(await this.view(replay.id, memberId)), replayed: true };

    const open = await this.db.reservation.count({ where: { memberId, status: { in: ['pending', 'ready'] } } });
    if (open >= this.cfg.MAX_OPEN_RESERVATIONS) throw new AppError(429, 'TOO_MANY_OPEN_RESERVATIONS', 'You already have open reservations. Collect or cancel one first.');

    const sets = await this.db.productSet.findMany({ where: { setNumber: { in: [...merged.keys()] } } });
    if (sets.length !== merged.size) throw new AppError(404, 'SET_UNKNOWN', 'One of these sets is no longer in the catalog.');
    const setIds = sets.map((s) => s.id).sort(); // stable lock order prevents deadlocks
    const byId = new Map(sets.map((s) => [s.id, s]));

    try {
      const created = await this.db.$transaction(async (tx) => {
        const now = this.clock.now();
        // Lock inventory rows in stable order, then reprice and validate under the lock.
        const inv = await tx.$queryRaw<{ setId: string; onHand: number; reserved: number; observedAt: Date }[]>(
          Prisma.sql`SELECT setId, onHand, reserved, observedAt FROM inventory WHERE storeId = ${store.id} AND setId IN (${Prisma.join(setIds)}) ORDER BY setId FOR UPDATE`);
        const invBy = new Map(inv.map((r) => [r.setId, r]));
        const offers = await tx.branchOffer.findMany({ where: { storeId: store.id, setId: { in: setIds } } });
        const offerBy = new Map(offers.map((o) => [o.setId, o]));

        const changed: unknown[] = [], short: unknown[] = [];
        const priced: { setId: string; qty: number; unit: bigint; version: number; currency: string }[] = [];
        for (const setId of setIds) {
          const s = byId.get(setId)!, want = merged.get(s.setNumber)!;
          const view = buildBranchView(offerBy.get(setId), invBy.get(setId), this.cfg, now);
          const offer = offerBy.get(setId);
          if (!offer || !view.offer || view.offer.freshness !== 'current') { changed.push({ set: s.setNumber, reason: 'price_unavailable' }); continue; }
          if (offer.sourceVersion !== want.offerVersion) { changed.push({ set: s.setNumber, was: { version: want.offerVersion }, now: { priceMinor: view.offer.priceMinor, version: offer.sourceVersion }, stock: view.stock.status }); continue; }
          const r = invBy.get(setId);
          const avail = r ? r.onHand - r.reserved : 0;
          if (avail < want.quantity) { short.push({ set: s.setNumber, requested: want.quantity, available: Math.max(0, avail) }); continue; }
          priced.push({ setId, qty: want.quantity, unit: BigInt(view.offer.priceMinor!), version: offer.sourceVersion, currency: offer.currency });
        }
        if (changed.length) throw new AppError(409, 'QUOTE_CHANGED', 'Some prices or availability changed.', { lines: changed });
        if (short.length) throw new AppError(409, 'INSUFFICIENT_STOCK', 'Not enough stock for some sets.', { lines: short });
        if (new Set(priced.map((p) => p.currency)).size > 1) throw new AppError(400, 'VALIDATION', 'Mixed currencies.');

        for (const p of priced) await tx.$executeRaw`UPDATE inventory SET reserved = reserved + ${p.qty} WHERE storeId = ${store.id} AND setId = ${p.setId}`;
        const id = uuidv7();
        const subtotal = priced.reduce((a, p) => a + p.unit * BigInt(p.qty), 0n);
        let ref = newRef();
        for (let i = 0; i < 5 && (await tx.reservation.findUnique({ where: { publicRef: ref } })); i++) ref = newRef();
        await tx.reservation.create({
          data: {
            id, publicRef: ref, memberId, storeId: store.id, status: 'pending', requestKey: input.requestKey, requestHash,
            subtotalMinor: subtotal, currency: priced[0]!.currency, createdAt: now,
            pendingExpiresAt: new Date(now.getTime() + this.cfg.PENDING_TIMEOUT_MIN * 60_000),
            lines: { create: priced.map((p) => ({ setId: p.setId, quantity: p.qty, unitPriceMinor: p.unit, currency: p.currency, offerVersion: p.version })) },
          },
        });
        await tx.reservationEvent.create({ data: { id: uuidv7(), reservationId: id, fromStatus: null, toStatus: 'pending', actorType: 'member', actorId: memberId, createdAt: now } });
        return id;
      }, { timeout: 15_000 });
      return { ...(await this.view(created, memberId)), replayed: false };
    } catch (e) {
      // Concurrent duplicate key: the unique (member, request_key) index fired. Return the original.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const again = await this.findByKey(memberId, input.requestKey, requestHash);
        if (again) return { ...(await this.view(again.id, memberId)), replayed: true };
      }
      throw e;
    }
  }

  private async findByKey(memberId: string, requestKey: string, hash: string) {
    const r = await this.db.reservation.findUnique({ where: { memberId_requestKey: { memberId, requestKey } } });
    if (!r) return null;
    if (r.requestHash !== hash) throw new AppError(422, 'IDEMPOTENCY_KEY_REUSED', 'This request key was already used with different contents.');
    return r;
  }

  // ---------------------------------------------------------------- reads
  async view(id: string, memberId?: string) {
    const r = await this.db.reservation.findFirst({ where: { id, ...(memberId ? { memberId } : {}) }, include: { store: true, lines: { include: { set: { include: { texts: true } } } } } });
    if (!r) throw new AppError(404, 'NOT_FOUND', 'Reservation not found.'); // foreign ids look identical to missing ones
    return {
      id: r.id, ref: r.publicRef, status: r.status as Status, store: { slug: r.store.slug, name: r.store.name },
      subtotal: { priceMinor: Number(r.subtotalMinor), currency: r.currency }, payment: 'pay_at_store' as const,
      // The private collection code is shown only while Ready.
      pickupCode: r.status === 'ready' && r.pickupCodeEnc ? decrypt(this.cfg.PHONE_ENC_KEY, r.pickupCodeEnc) : null,
      pendingExpiresAt: r.status === 'pending' ? r.pendingExpiresAt?.toISOString() ?? null : null,
      collectBy: r.status === 'ready' ? r.expiresAt?.toISOString() ?? null : null, createdAt: r.createdAt.toISOString(),
      lines: r.lines.map((l) => ({ set: l.set.setNumber, name: l.set.texts.find((t) => t.locale === 'en')?.name ?? '', imageKey: l.set.imageKey, quantity: l.quantity, unit: { priceMinor: Number(l.unitPriceMinor), currency: l.currency } })),
    };
  }

  async list(memberId: string) {
    const rows = await this.db.reservation.findMany({ where: { memberId }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true } });
    return { items: await Promise.all(rows.map((r) => this.view(r.id, memberId))) };
  }

  // ---------------------------------------------------------------- transitions
  /** Moves from one of `from` to `to`; releases/commits stock exactly once via a conditional status UPDATE inside one transaction. */
  private async transition(id: string, from: Status[], to: Status, actor: Actor, extra: Prisma.ReservationUpdateManyMutationInput = {}, effect: 'none' | 'release' | 'sale' = 'none') {
    const now = this.clock.now();
    return this.db.$transaction(async (tx: Tx) => {
      const won = await tx.reservation.updateMany({ where: { id, status: { in: from } }, data: { status: to, ...extra } });
      if (won.count !== 1) throw new AppError(409, 'INVALID_TRANSITION', `This reservation can’t be changed from its current state.`);
      const r = await tx.reservation.findUniqueOrThrow({ where: { id }, include: { lines: true } });
      await tx.reservationEvent.create({ data: { id: uuidv7(), reservationId: id, fromStatus: from.length === 1 ? from[0]! : null, toStatus: to, actorType: actor.type, actorId: actor.id ?? null, createdAt: now } });
      if (effect !== 'none') {
        const lines = [...r.lines].sort((a, b) => a.setId.localeCompare(b.setId));
        for (const l of lines) {
          if (effect === 'release') await tx.$executeRaw`UPDATE inventory SET reserved = reserved - ${l.quantity} WHERE storeId = ${r.storeId} AND setId = ${l.setId}`;
          else await tx.$executeRaw`UPDATE inventory SET reserved = reserved - ${l.quantity}, onHand = onHand - ${l.quantity}, observedAt = ${now} WHERE storeId = ${r.storeId} AND setId = ${l.setId}`;
        }
      }
      return r;
    });
  }

  async cancel(memberId: string, id: string) {
    await this.view(id, memberId); // ownership: 404 for others
    await this.transition(id, ['pending', 'ready'], 'cancelled', { type: 'member', id: memberId }, {}, 'release');
    return this.view(id, memberId);
  }

  async accept(id: string, staffId: string) {
    const code = pickupCode(), now = this.clock.now();
    const r = await this.transition(id, ['pending'], 'ready', { type: 'staff', id: staffId }, {
      pickupCodeDigest: sha256(code), pickupCodeEnc: encrypt(this.cfg.PHONE_ENC_KEY, code), readyAt: now,
      expiresAt: new Date(now.getTime() + this.cfg.READY_HOLD_HOURS * 3600_000), pendingExpiresAt: null,
    });
    await this.notifyMember(r.memberId, 'Ready to collect', `Your reservation ${r.publicRef} is ready for pickup.`, { reservationId: id });
  }
  async decline(id: string, staffId: string) {
    const r = await this.transition(id, ['pending'], 'declined', { type: 'staff', id: staffId }, { pendingExpiresAt: null }, 'release');
    await this.notifyMember(r.memberId, 'Reservation declined', `We couldn’t hold ${r.publicRef}.`, { reservationId: id });
  }
  /** Staff verifies the member's private code against its digest, then commits the sale (onHand and reserved both drop). */
  async collect(id: string, staffId: string, code: string) {
    const r = await this.db.reservation.findUnique({ where: { id } });
    if (!r || r.status !== 'ready') throw new AppError(409, 'INVALID_TRANSITION', 'This reservation isn’t ready for collection.');
    if (!r.pickupCodeDigest || !safeEqual(r.pickupCodeDigest, sha256(code.toUpperCase().trim()))) throw new AppError(403, 'FORBIDDEN', 'That pickup code doesn’t match.');
    await this.transition(id, ['ready'], 'collected', { type: 'staff', id: staffId }, {}, 'sale');
  }

  /** Worker: expire stale pendings and holds. Idempotent and safe to run on several instances. */
  async expireDue() {
    const now = this.clock.now();
    const due = await this.db.reservation.findMany({
      where: { OR: [{ status: 'pending', pendingExpiresAt: { lte: now } }, { status: 'ready', expiresAt: { lte: now } }] }, select: { id: true, status: true },
    });
    let n = 0;
    for (const d of due) {
      try { await this.transition(d.id, [d.status as Status], 'expired', { type: 'system' }, {}, 'release'); n++; } catch (e) { if (!(e instanceof AppError)) throw e; }
    }
    return { expired: n };
  }

  private async notifyMember(memberId: string, title: string, body: string, data: Record<string, string>) {
    const tokens = (await this.db.pushToken.findMany({ where: { memberId } })).map((t) => t.token);
    try { await this.push.send(tokens, { title, body, data }); } catch { /* notification retry is the worker's job; never fail the transition */ }
  }
}
