import { Inject, Injectable } from '@nestjs/common';
import { normalizeGtin } from '@brick/contracts';
import { PrismaService } from '../db/prisma.service.js';
import { CONFIG, type Config } from '../config.js';
import { CLOCK, type Clock } from '../common/clock.js';
import { AppError } from '../common/errors.js';
import { buildBranchView, type BranchView } from './branch-view.js';

export type SetSummary = {
  set: string; name: string; theme: string; pieces: number | null; minAge: number | null;
  imageKey: string | null; branch: BranchView;
};

@Injectable()
export class CatalogService {
  constructor(
    @Inject(PrismaService) private db: PrismaService,
    @Inject(CONFIG) private cfg: Config,
    @Inject(CLOCK) private clock: Clock,
  ) {}

  async listStores() {
    const rows = await this.db.store.findMany({ orderBy: { name: 'asc' } });
    return rows.map((s) => ({ slug: s.slug, name: s.name, timezone: s.timezone, reservationsEnabled: s.reservationsEnabled, huntEnabled: s.huntEnabled }));
  }

  async requireStore(slug: string) {
    const s = await this.db.store.findUnique({ where: { slug } });
    if (!s) throw new AppError(404, 'NOT_FOUND', 'Unknown store.');
    return s;
  }

  private nameFor(texts: { locale: string; name: string }[], locale: string) {
    return (texts.find((t) => t.locale === locale) ?? texts.find((t) => t.locale === 'en') ?? texts[0])?.name ?? '';
  }

  async viewFor(storeId: string, setId: string): Promise<BranchView> {
    const [offer, inv] = await Promise.all([
      this.db.branchOffer.findUnique({ where: { storeId_setId: { storeId, setId } } }),
      this.db.inventory.findUnique({ where: { storeId_setId: { storeId, setId } } }),
    ]);
    return buildBranchView(offer, inv, this.cfg, this.clock.now());
  }

  async search(p: { store: string; q?: string; theme?: string; maxPriceMinor?: number; age?: number; available?: boolean; sort?: 'price_asc' | 'price_desc' | 'newest'; cursor?: string; limit: number; locale: string }) {
    const store = await this.requireStore(p.store);
    const sets = await this.db.productSet.findMany({
      where: { active: true, ...(p.theme ? { theme: { slug: p.theme } } : {}), ...(p.age != null ? { OR: [{ minAge: null }, { minAge: { lte: p.age } }] } : {}) },
      include: { theme: true, texts: true, offers: { where: { storeId: store.id } }, inventory: { where: { storeId: store.id } } },
    });
    const q = p.q?.trim().toLowerCase();
    let rows = sets.map((s) => ({
      s, name: this.nameFor(s.texts, p.locale),
      branch: buildBranchView(s.offers[0], s.inventory[0], this.cfg, this.clock.now()),
    }));
    rows = rows.filter((r) => r.branch.carried);
    if (q) rows = rows.filter((r) => r.s.setNumber === q || r.s.setNumber.startsWith(q) || r.s.texts.some((t) => t.name.toLowerCase().includes(q)) || r.s.theme.name.toLowerCase().includes(q));
    if (p.available) rows = rows.filter((r) => r.branch.stock.status === 'in_stock' || r.branch.stock.status === 'low_stock');
    if (p.maxPriceMinor != null) rows = rows.filter((r) => r.branch.offer?.priceMinor != null && r.branch.offer.priceMinor <= p.maxPriceMinor!);
    const price = (r: (typeof rows)[number]) => r.branch.offer?.priceMinor ?? Number.POSITIVE_INFINITY; // unknown sorts last
    if (p.sort === 'price_asc') rows.sort((a, b) => price(a) - price(b) || a.s.setNumber.localeCompare(b.s.setNumber));
    else if (p.sort === 'price_desc') rows.sort((a, b) => (price(b) === Infinity ? -1 : price(b)) - (price(a) === Infinity ? -1 : price(a)) || a.s.setNumber.localeCompare(b.s.setNumber));
    else rows.sort((a, b) => (b.s.releasedAt?.getTime() ?? 0) - (a.s.releasedAt?.getTime() ?? 0) || a.s.setNumber.localeCompare(b.s.setNumber));
    const offset = p.cursor ? Number(Buffer.from(p.cursor, 'base64url').toString()) || 0 : 0;
    const page = rows.slice(offset, offset + p.limit);
    const next = offset + p.limit < rows.length ? Buffer.from(String(offset + p.limit)).toString('base64url') : null;
    return {
      total: rows.length, nextCursor: next,
      items: page.map<SetSummary>((r) => ({ set: r.s.setNumber, name: r.name, theme: r.s.theme.name, pieces: r.s.pieces, minAge: r.s.minAge, imageKey: r.s.imageKey, branch: r.branch })),
    };
  }

  async setDetail(number: string, storeSlug: string, locale: string) {
    const store = await this.requireStore(storeSlug);
    const s = await this.db.productSet.findUnique({ where: { setNumber: number }, include: { theme: true, texts: true } });
    if (!s || !s.active) throw new AppError(404, 'SET_UNKNOWN', 'We don’t have this set in the catalog.');
    const text = s.texts.find((t) => t.locale === locale) ?? s.texts.find((t) => t.locale === 'en');
    const stores = await this.db.store.findMany({ orderBy: { name: 'asc' } });
    const others = await Promise.all(stores.map(async (st) => ({ store: st.slug, name: st.name, branch: await this.viewFor(st.id, s.id) })));
    return {
      set: s.setNumber, name: this.nameFor(s.texts, locale), theme: s.theme.name, pieces: s.pieces, minAge: s.minAge,
      description: text?.description ?? null, highlight: text?.highlightValue ? { value: text.highlightValue, label: text.highlightLabel } : null,
      imageKey: s.imageKey, branch: others.find((o) => o.store === store.slug)!.branch, stores: others,
    };
  }

  /** Barcode and set number are distinct inputs. A retail barcode carries no price. */
  async lookupByGtin(storeSlug: string, rawGtin: string, locale: string) {
    const g = normalizeGtin(rawGtin);
    if (!g.ok) throw new AppError(422, 'INVALID_GTIN', 'That barcode doesn’t look right.', { reason: g.reason });
    const bc = await this.db.barcode.findUnique({ where: { gtin14: g.gtin14 }, include: { set: true } });
    if (!bc || !bc.set.active) throw new AppError(404, 'BARCODE_UNKNOWN', 'No match for this barcode.');
    return this.lookupResult(storeSlug, bc.set.setNumber, locale, g.gtin14);
  }

  async lookupBySet(storeSlug: string, setNumber: string, locale: string) {
    return this.lookupResult(storeSlug, setNumber, locale, null);
  }

  private async lookupResult(storeSlug: string, setNumber: string, locale: string, gtin14: string | null) {
    const d = await this.setDetail(setNumber, storeSlug, locale);
    return { gtin14, set: d.set, name: d.name, theme: d.theme, imageKey: d.imageKey, status: d.branch.carried ? 'carried' : 'not_carried', branch: d.branch, stores: d.stores };
  }

  /** Reprice a bag for a branch. Reports only; never mutates. */
  async quote(storeSlug: string, lines: { set: string; quantity: number }[]) {
    const store = await this.requireStore(storeSlug);
    const out = [];
    for (const l of lines) {
      const s = await this.db.productSet.findUnique({ where: { setNumber: l.set }, include: { texts: true } });
      if (!s) { out.push({ set: l.set, quantity: l.quantity, known: false as const }); continue; }
      const branch = await this.viewFor(store.id, s.id);
      out.push({ set: l.set, name: this.nameFor(s.texts, 'en'), quantity: l.quantity, known: true as const, imageKey: s.imageKey, branch });
    }
    return { store: store.slug, lines: out };
  }
}
