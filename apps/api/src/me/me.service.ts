import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../db/prisma.service.js';
import { CLOCK, type Clock } from '../common/clock.js';
import { AppError } from '../common/errors.js';
import { uuidv7 } from '../common/crypto.js';
import { AuthService } from '../auth/auth.service.js';
import { SessionService } from '../auth/session.service.js';
import { CatalogService } from '../catalog/catalog.service.js';

@Injectable()
export class MeService {
  constructor(
    @Inject(PrismaService) private db: PrismaService, @Inject(CLOCK) private clock: Clock,
    @Inject(AuthService) private auth: AuthService, @Inject(SessionService) private sessions: SessionService,
    @Inject(CatalogService) private catalog: CatalogService,
  ) {}

  profile(memberId: string) { return this.auth.memberView(memberId); }

  async update(memberId: string, p: { displayName?: string | null; locale?: 'en' | 'ar'; preferredStore?: string | null; marketingConsent?: boolean }) {
    let preferredStoreId: string | null | undefined;
    if (p.preferredStore !== undefined) preferredStoreId = p.preferredStore === null ? null : (await this.catalog.requireStore(p.preferredStore)).id;
    await this.db.member.update({
      where: { id: memberId },
      data: {
        ...(p.displayName !== undefined ? { displayName: p.displayName } : {}), ...(p.locale ? { locale: p.locale } : {}),
        ...(preferredStoreId !== undefined ? { preferredStoreId } : {}),
        ...(p.marketingConsent !== undefined ? { marketingConsentAt: p.marketingConsent ? this.clock.now() : null } : {}),
      },
    });
    return this.profile(memberId);
  }

  /** Account deletion: revoke sessions, erase PII and member data. Reservations are retained anonymised for the retention window. */
  async deleteAccount(memberId: string) {
    await this.sessions.revokeAll(memberId);
    await this.db.$transaction([
      this.db.wish.deleteMany({ where: { memberId } }), this.db.alert.deleteMany({ where: { memberId } }),
      this.db.build.deleteMany({ where: { memberId } }), this.db.gameSession.deleteMany({ where: { memberId } }),
      this.db.xpLedger.deleteMany({ where: { memberId } }), this.db.memberBadge.deleteMany({ where: { memberId } }),
      this.db.pushToken.deleteMany({ where: { memberId } }),
      this.db.member.update({ where: { id: memberId }, data: { deletedAt: this.clock.now(), displayName: null, phoneEnc: '', phoneLast2: '00', phoneLookup: ('deleted:' + memberId).replace(/-/g, '').padEnd(64, '0').slice(0, 64), preferredStoreId: null, marketingConsentAt: null } }),
    ]);
  }

  // ---- wishlist ----
  async wishes(memberId: string, storeSlug?: string) {
    const rows = await this.db.wish.findMany({ where: { memberId }, include: { set: { include: { theme: true, texts: true } } }, orderBy: { createdAt: 'desc' } });
    const store = storeSlug ? await this.catalog.requireStore(storeSlug) : null;
    return { items: await Promise.all(rows.map(async (w) => ({ set: w.set.setNumber, name: w.set.texts.find((t) => t.locale === 'en')?.name ?? '', theme: w.set.theme.name, imageKey: w.set.imageKey, branch: store ? await this.catalog.viewFor(store.id, w.setId) : null }))) };
  }
  private async setId(n: string) {
    const s = await this.db.productSet.findUnique({ where: { setNumber: n } });
    if (!s) throw new AppError(404, 'SET_UNKNOWN', 'Unknown set.');
    return s.id;
  }
  async addWish(memberId: string, set: string) {
    const setId = await this.setId(set);
    await this.db.wish.upsert({ where: { memberId_setId: { memberId, setId } }, update: {}, create: { memberId, setId } });
  }
  async removeWish(memberId: string, set: string) {
    const s = await this.db.productSet.findUnique({ where: { setNumber: set } });
    if (s) await this.db.wish.deleteMany({ where: { memberId, setId: s.id } });
  }
  /** Merge guest wishlist by set ID on sign-in. Unknown sets are skipped and reported. */
  async mergeWishes(memberId: string, sets: string[]) {
    const known = await this.db.productSet.findMany({ where: { setNumber: { in: sets } } });
    for (const s of known) await this.db.wish.upsert({ where: { memberId_setId: { memberId, setId: s.id } }, update: {}, create: { memberId, setId: s.id } });
    return { merged: known.map((s) => s.setNumber), skipped: sets.filter((x) => !known.some((k) => k.setNumber === x)) };
  }

  // ---- builds ----
  async builds(memberId: string) {
    const rows = await this.db.build.findMany({ where: { memberId }, include: { set: { include: { texts: true } } }, orderBy: { createdAt: 'desc' } });
    return { items: rows.map(this.buildView) };
  }
  private buildView = (b: { id: string; status: string; currentBag: number; totalBags: number; completedAt: Date | null; set: { setNumber: string; pieces: number | null; imageKey: string | null; texts: { locale: string; name: string }[] } }) => ({
    id: b.id, set: b.set.setNumber, name: b.set.texts.find((t) => t.locale === 'en')?.name ?? '', pieces: b.set.pieces, imageKey: b.set.imageKey,
    status: b.status, currentBag: b.currentBag, totalBags: b.totalBags, completedAt: b.completedAt?.toISOString() ?? null,
  });
  private checkProgress(cur: number, total: number) {
    if (cur < 0 || total < 1 || cur > total) throw new AppError(422, 'BUILD_PROGRESS_OUT_OF_RANGE', 'Progress must be between 0 and the total number of bags.');
  }
  /** A scan alone never confirms a purchase: the user records the build explicitly. */
  async addBuild(memberId: string, p: { set: string; currentBag?: number; totalBags?: number }) {
    const total = p.totalBags ?? 1, cur = p.currentBag ?? 0;
    this.checkProgress(cur, total);
    const setId = await this.setId(p.set);
    const b = await this.db.build.create({ data: { id: uuidv7(), memberId, setId, currentBag: cur, totalBags: total }, include: { set: { include: { texts: true } } } });
    return this.buildView(b);
  }
  async updateBuild(memberId: string, id: string, p: { currentBag?: number; totalBags?: number; status?: 'building' | 'complete' }) {
    const b = await this.db.build.findFirst({ where: { id, memberId } });
    if (!b) throw new AppError(404, 'NOT_FOUND', 'Build not found.');
    const total = p.totalBags ?? b.totalBags;
    let cur = p.currentBag ?? b.currentBag;
    const status = p.status ?? b.status;
    if (status === 'complete') cur = total;
    this.checkProgress(cur, total);
    const u = await this.db.build.update({ where: { id }, data: { currentBag: cur, totalBags: total, status, completedAt: status === 'complete' ? (b.completedAt ?? this.clock.now()) : null }, include: { set: { include: { texts: true } } } });
    return this.buildView(u);
  }
  async deleteBuild(memberId: string, id: string) { await this.db.build.deleteMany({ where: { id, memberId } }); }

  // ---- restock alerts (opt-in per store and item) ----
  async alerts(memberId: string) {
    const rows = await this.db.alert.findMany({ where: { memberId, unsubscribedAt: null }, include: { set: true } });
    const stores = new Map((await this.db.store.findMany()).map((s) => [s.id, s.slug]));
    return { items: rows.map((a) => ({ store: stores.get(a.storeId), set: a.set.setNumber, armed: a.armed })) };
  }
  async setAlert(memberId: string, storeSlug: string, set: string) {
    const store = await this.catalog.requireStore(storeSlug); const setId = await this.setId(set);
    await this.db.alert.upsert({ where: { memberId_storeId_setId: { memberId, storeId: store.id, setId } }, update: { armed: true, unsubscribedAt: null }, create: { id: uuidv7(), memberId, storeId: store.id, setId } });
  }
  async clearAlert(memberId: string, storeSlug: string, set: string) {
    const store = await this.catalog.requireStore(storeSlug); const setId = await this.setId(set);
    await this.db.alert.updateMany({ where: { memberId, storeId: store.id, setId }, data: { armed: false, unsubscribedAt: this.clock.now() } });
  }
  /** The wishlist-screen toggle: per-item alerts for every wishlist set at this branch. */
  async setWishlistAlerts(memberId: string, storeSlug: string, on: boolean) {
    const wishes = await this.db.wish.findMany({ where: { memberId }, include: { set: true } });
    for (const w of wishes) on ? await this.setAlert(memberId, storeSlug, w.set.setNumber) : await this.clearAlert(memberId, storeSlug, w.set.setNumber);
    return { count: wishes.length };
  }

  async setPushToken(memberId: string, token: string, platform: 'ios' | 'android') {
    await this.db.pushToken.upsert({ where: { token }, update: { memberId, platform }, create: { token, memberId, platform } });
  }
  /** Removes every push token this member registered (the "notifications off" switch). */
  async clearPushTokens(memberId: string) { await this.db.pushToken.deleteMany({ where: { memberId } }); }
}
