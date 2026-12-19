import { createHash } from 'node:crypto';
import { normalizeGtin } from '@brick/contracts';
import type { PrismaService } from '../db/prisma.service.js';
import { uuidv7 } from '../common/crypto.js';

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((c) => c !== '')) rows.push(row); row = []; }
    else cur += ch;
  }
  row.push(cur); if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

export type ImportReport = { dryRun: boolean; alreadyImported: boolean; rows: number; created: number; updated: number; rejected: { line: number; reason: string }[]; missingPhotos: string[] };
const COLS = ['set_number', 'theme', 'name_en', 'name_ar', 'pieces', 'min_age', 'gtin', 'image_key'] as const;

/**
 * Catalog CSV: set_number,theme,name_en,name_ar,pieces,min_age,gtin,image_key
 * Rejects bad or duplicate GTINs (in the file or already owned by another set) and reports rows without a photo.
 * Prices and stock are NOT imported here; they come from the price authority adapter.
 */
export async function importCatalogCsv(db: PrismaService, csv: string, opts: { dryRun?: boolean } = {}): Promise<ImportReport> {
  const dryRun = opts.dryRun ?? true;
  const digest = createHash('sha256').update(csv).digest('hex');
  const rep: ImportReport = { dryRun, alreadyImported: false, rows: 0, created: 0, updated: 0, rejected: [], missingPhotos: [] };
  if (!dryRun && (await db.catalogImport.findUnique({ where: { fileDigest: digest } }))) return { ...rep, alreadyImported: true };
  const [head, ...body] = parseCsv(csv);
  if (!head || COLS.some((c, i) => head[i]?.trim() !== c)) { rep.rejected.push({ line: 1, reason: `header must be: ${COLS.join(',')}` }); return rep; }
  const seenGtin = new Map<string, string>();
  const good: { set: string; theme: string; en: string; ar: string | null; pieces: number | null; age: number | null; gtin: string; img: string | null }[] = [];
  body.forEach((r, i) => {
    const line = i + 2, [set = '', theme = '', en = '', ar = '', pieces = '', age = '', gtin = '', img = ''] = r.map((x) => x.trim());
    if (!/^\d{3,12}$/.test(set)) return void rep.rejected.push({ line, reason: 'set_number must be 3-12 digits' });
    if (!theme || !en) return void rep.rejected.push({ line, reason: 'theme and name_en are required' });
    const g = normalizeGtin(gtin);
    if (!g.ok) return void rep.rejected.push({ line, reason: `gtin ${g.reason}` });
    const prior = seenGtin.get(g.gtin14);
    if (prior !== undefined) return void rep.rejected.push({ line, reason: `duplicate gtin (also set ${prior})` });
    seenGtin.set(g.gtin14, set);
    const num = (v: string) => (v === '' ? null : Number.isInteger(Number(v)) && Number(v) >= 0 ? Number(v) : NaN);
    const p = num(pieces), a = num(age);
    if (Number.isNaN(p) || Number.isNaN(a)) return void rep.rejected.push({ line, reason: 'pieces/min_age must be whole numbers' });
    if (!img) rep.missingPhotos.push(set);
    good.push({ set, theme, en, ar: ar || null, pieces: p, age: a, gtin: g.gtin14, img: img || null });
  });
  const owners = await db.barcode.findMany({ where: { gtin14: { in: good.map((g) => g.gtin) } }, include: { set: true } });
  const clash = new Map(owners.map((o) => [o.gtin14, o.set.setNumber]));
  const ok = good.filter((g) => { const o = clash.get(g.gtin); if (o && o !== g.set) { rep.rejected.push({ line: 0, reason: `gtin for set ${g.set} already belongs to set ${o}` }); return false; } return true; });
  rep.rows = ok.length;
  const existing = new Set((await db.productSet.findMany({ where: { setNumber: { in: ok.map((g) => g.set) } }, select: { setNumber: true } })).map((x) => x.setNumber));
  rep.created = ok.filter((g) => !existing.has(g.set)).length; rep.updated = ok.length - rep.created;
  if (dryRun) return rep;
  await db.$transaction(async (tx) => {
    for (const g of ok) {
      const slug = g.theme.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
      const theme = await tx.theme.upsert({ where: { slug }, update: {}, create: { id: uuidv7(), slug, name: g.theme } });
      const set = await tx.productSet.upsert({ where: { setNumber: g.set }, update: { themeId: theme.id, pieces: g.pieces, minAge: g.age, ...(g.img ? { imageKey: g.img } : {}) }, create: { id: uuidv7(), setNumber: g.set, themeId: theme.id, pieces: g.pieces, minAge: g.age, imageKey: g.img } });
      await tx.setText.upsert({ where: { setId_locale: { setId: set.id, locale: 'en' } }, update: { name: g.en }, create: { setId: set.id, locale: 'en', name: g.en } });
      if (g.ar) await tx.setText.upsert({ where: { setId_locale: { setId: set.id, locale: 'ar' } }, update: { name: g.ar }, create: { setId: set.id, locale: 'ar', name: g.ar } });
      await tx.barcode.upsert({ where: { gtin14: g.gtin }, update: {}, create: { gtin14: g.gtin, setId: set.id, source: 'import' } });
    }
    await tx.catalogImport.create({ data: { fileDigest: digest, rows: ok.length } });
  }, { timeout: 60_000 });
  return rep;
}
