import { Inject, Injectable } from '@nestjs/common';
import { verify } from 'argon2';
import { PrismaService } from '../db/prisma.service.js';
import { CONFIG, type Config } from '../config.js';
import { CLOCK, type Clock } from '../common/clock.js';
import { AppError } from '../common/errors.js';
import { decrypt } from '../common/crypto.js';
import { RateLimitService } from '../common/rate-limit.service.js';
import { SessionService } from '../auth/session.service.js';
import { ReservationsService } from '../reservations/reservations.service.js';
import { InventoryService } from '../catalog/inventory.service.js';
import { verifyTotp } from './totp.js';

const STAFF_TTL_S = 8 * 3600;

@Injectable()
export class StaffService {
  constructor(
    @Inject(PrismaService) private db: PrismaService, @Inject(CONFIG) private cfg: Config, @Inject(CLOCK) private clock: Clock,
    @Inject(RateLimitService) private rl: RateLimitService, @Inject(SessionService) private sessions: SessionService,
    @Inject(ReservationsService) private res: ReservationsService, @Inject(InventoryService) private inv: InventoryService,
  ) {}

  async login(email: string, password: string, totp: string | undefined, ip: string) {
    const e = email.trim().toLowerCase();
    for (const l of [{ key: `staff:${e}`, max: 10, windowSec: 900 }, { key: `staff-ip:${ip}`, max: 30, windowSec: 900 }]) {
      const r = await this.rl.hit(l);
      if (!r.allowed) throw new AppError(429, 'RATE_LIMITED', 'Too many attempts. Try again later.', { retryAfterSeconds: r.retryAfterSeconds });
    }
    const u = await this.db.staffUser.findUnique({ where: { email: e } });
    const ok = u?.active ? await verify(u.passwordHash, password).catch(() => false) : await verify('$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHRzb21lc2FsdA$Z2hvc3RoYXNoZ2hvc3RoYXNoZ2hvc3RoYXNoMTI', password).catch(() => false);
    if (!u || !u.active || !ok) throw new AppError(401, 'UNAUTHORIZED', 'Email or password is incorrect.');
    if (u.totpSecretEnc) {
      const secret = decrypt(this.cfg.PHONE_ENC_KEY, u.totpSecretEnc);
      if (!totp || !verifyTotp(secret, totp, this.clock.now().getTime())) throw new AppError(401, 'UNAUTHORIZED', 'Email or password is incorrect.');
    }
    return { accessToken: await this.sessions.signAccess(u.id, 'staff', STAFF_TTL_S), staff: { id: u.id, email: u.email } };
  }

  async stores(staffId: string) {
    const roles = await this.db.staffBranchRole.findMany({ where: { staffId }, include: { store: true } });
    return { items: roles.map((r) => ({ slug: r.store.slug, name: r.store.name, role: r.role })) };
  }

  private async roleFor(staffId: string, storeId: string) {
    const r = await this.db.staffBranchRole.findUnique({ where: { staffId_storeId: { staffId, storeId } } });
    if (!r) throw new AppError(403, 'BRANCH_FORBIDDEN', 'You don’t have access to this branch.');
    return r;
  }
  async assertStoreSlug(staffId: string, slug: string) {
    const s = await this.db.store.findUnique({ where: { slug } });
    if (!s) throw new AppError(403, 'BRANCH_FORBIDDEN', 'You don’t have access to this branch.'); // same answer as no-role: no existence oracle
    await this.roleFor(staffId, s.id);
    return s;
  }
  private async reservationStore(staffId: string, id: string) {
    const r = await this.db.reservation.findUnique({ where: { id }, select: { storeId: true } });
    if (!r) throw new AppError(403, 'BRANCH_FORBIDDEN', 'You don’t have access to this branch.');
    await this.roleFor(staffId, r.storeId);
  }

  async list(staffId: string, slug: string, status?: string) {
    const s = await this.assertStoreSlug(staffId, slug);
    const rows = await this.db.reservation.findMany({
      where: { storeId: s.id, ...(status ? { status } : { status: { in: ['pending', 'ready'] } }) }, orderBy: { createdAt: 'asc' }, take: 100,
      include: { lines: { include: { set: { include: { texts: true } } } }, member: { select: { displayName: true, phoneLast2: true } } },
    });
    return { items: rows.map((r) => ({
      id: r.id, ref: r.publicRef, status: r.status, createdAt: r.createdAt.toISOString(), pendingExpiresAt: r.pendingExpiresAt?.toISOString() ?? null, collectBy: r.expiresAt?.toISOString() ?? null,
      subtotal: { priceMinor: Number(r.subtotalMinor), currency: r.currency },
      member: { name: r.member.displayName, phoneLast2: r.member.phoneLast2 }, // never the full number or the pickup code
      lines: r.lines.map((l) => ({ set: l.set.setNumber, name: l.set.texts.find((t) => t.locale === 'en')?.name ?? '', quantity: l.quantity })),
    })) };
  }

  async accept(staffId: string, id: string) { await this.reservationStore(staffId, id); await this.res.accept(id, staffId); }
  async decline(staffId: string, id: string) { await this.reservationStore(staffId, id); await this.res.decline(id, staffId); }
  async collect(staffId: string, id: string, code: string) { await this.reservationStore(staffId, id); await this.res.collect(id, staffId, code); }

  async setStock(staffId: string, slug: string, set: string, onHand: number) {
    const s = await this.assertStoreSlug(staffId, slug);
    const p = await this.db.productSet.findUnique({ where: { setNumber: set } });
    if (!p) throw new AppError(404, 'SET_UNKNOWN', 'Unknown set.');
    await this.inv.setOnHand(s.id, p.id, onHand);
  }
  async setPrice(staffId: string, slug: string, set: string, priceMinor: number, currency: string) {
    const s = await this.assertStoreSlug(staffId, slug);
    const role = await this.roleFor(staffId, s.id);
    if (role.role !== 'manager') throw new AppError(403, 'FORBIDDEN', 'Only a manager can change prices.');
    const p = await this.db.productSet.findUnique({ where: { setNumber: set } });
    if (!p) throw new AppError(404, 'SET_UNKNOWN', 'Unknown set.');
    await this.inv.setPrice(s.id, p.id, priceMinor, currency);
  }
}
