import { DEMO_SETS, DEMO_STORES, DEMO_CURRENCY } from '@brick/contracts';
import { hash } from 'argon2';
import type { PrismaService } from '../db/prisma.service.js';
import { uuidv7 } from '../common/crypto.js';

/** DEMO DATA ONLY (never run against production). Idempotent. */
export async function seedDemo(db: PrismaService, now = new Date()) {
  const themes = new Map<string, string>();
  for (const s of DEMO_SETS) {
    if (themes.has(s.theme)) continue;
    const slug = s.theme.toLowerCase().replace(/\s+/g, '-');
    const t = await db.theme.upsert({ where: { slug }, update: {}, create: { id: uuidv7(), slug, name: s.theme } });
    themes.set(s.theme, t.id);
  }
  const stores: Awaited<ReturnType<typeof db.store.upsert>>[] = [];
  for (const st of DEMO_STORES) {
    stores.push(await db.store.upsert({ where: { slug: st.slug }, update: {}, create: { id: uuidv7(), slug: st.slug, name: st.name, reservationsEnabled: true, huntEnabled: true } }));
  }
  const sets: Awaited<ReturnType<typeof db.productSet.upsert>>[] = [];
  for (const s of DEMO_SETS) {
    const set = await db.productSet.upsert({
      where: { setNumber: s.set }, update: {},
      create: { id: uuidv7(), setNumber: s.set, themeId: themes.get(s.theme)!, pieces: s.pieces, minAge: s.age, imageKey: s.art },
    });
    sets.push(set);
    await db.setText.upsert({ where: { setId_locale: { setId: set.id, locale: 'en' } }, update: {}, create: { setId: set.id, locale: 'en', name: s.name } });
    await db.barcode.upsert({ where: { gtin14: s.gtin13.padStart(14, '0') }, update: {}, create: { gtin14: s.gtin13.padStart(14, '0'), setId: set.id, source: 'fixture' } });
    for (let i = 0; i < stores.length; i++) {
      const store = stores[i]!;
      if (s.priceMinor !== null) await db.branchOffer.upsert({
        where: { storeId_setId: { storeId: store.id, setId: set.id } }, update: {},
        create: { storeId: store.id, setId: set.id, priceMinor: BigInt(s.priceMinor), currency: DEMO_CURRENCY, observedAt: now, sourceVersion: 1 },
      });
      await db.inventory.upsert({
        where: { storeId_setId: { storeId: store.id, setId: set.id } }, update: {},
        create: { storeId: store.id, setId: set.id, onHand: s.onHand[i]!, reserved: 0, observedAt: now },
      });
    }
  }
  // Demo hunt at Dbayeh: green dragon, teal 723-piece off-roader, sunflower painting.
  const dbayeh = stores[0]!;
  const existing = await db.campaign.findFirst({ where: { storeId: dbayeh.id } });
  if (!existing) {
    const c = await db.campaign.create({ data: { id: uuidv7(), storeId: dbayeh.id, startsOn: new Date('2026-01-01'), endsOn: new Date('2099-12-31') } });
    const by = (n: string) => sets.find((x) => x.setNumber === n)!.id;
    const clues = [
      ['71847', 'I breathe fire and wear green scales. Find my pagoda.', 'Look near the NINJAGO shelf.'],
      ['42227', 'I have four wheels, a teal body and 723 pieces. What am I?', 'Technic shelf, bottom row.'],
      ['31215', 'I am a painting made of bricks, full of sunflowers.', 'Look on the wall display.'],
    ] as const;
    for (let i = 0; i < clues.length; i++) {
      await db.clue.create({ data: { id: uuidv7(), campaignId: c.id, sequence: i + 1, targetSetId: by(clues[i]![0]), text: clues[i]![1], hint: clues[i]![2] } });
    }
  }
  return { stores, sets };
}

/** Dev-only staff account. Never create in production. */
export async function seedDevStaff(db: PrismaService, email = 'staff@example.test', password = 'dev-password-change-me') {
  const stores = await db.store.findMany();
  const staff = await db.staffUser.upsert({
    where: { email }, update: {}, create: { id: uuidv7(), email, passwordHash: await hash(password) },
  });
  for (const s of stores) await db.staffBranchRole.upsert({ where: { staffId_storeId: { staffId: staff.id, storeId: s.id } }, update: {}, create: { staffId: staff.id, storeId: s.id, role: 'staff' } });
  return staff;
}
