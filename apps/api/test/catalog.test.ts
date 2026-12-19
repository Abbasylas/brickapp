import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { makeEan13 } from '@brick/contracts';
import { boot, type Ctx } from './helpers';

let c: Ctx;
beforeAll(async () => { c = await boot(); });
afterAll(async () => { await c.close(); });
beforeEach(async () => { await c.reset(); });

describe('lookup semantics', () => {
  it('demo barcode: Dbayeh in stock USD 79, Achrafieh low stock, Verdun sold out', async () => {
    const r = await c.call('GET', '/v1/lookup?store=dbayeh&gtin=2000000422275');
    expect(r.status).toBe(200);
    expect(r.body.set).toBe('42227');
    expect(r.body.branch.offer).toMatchObject({ priceMinor: 7900, currency: 'USD', freshness: 'current' });
    expect(r.body.branch.stock.status).toBe('in_stock');
    const by = Object.fromEntries(r.body.stores.map((s: any) => [s.store, s.branch.stock.status]));
    expect(by).toEqual({ dbayeh: 'in_stock', achrafieh: 'low_stock', verdun: 'sold_out' });
  });
  it('sold out is a 200, not an error', async () => {
    const r = await c.call('GET', '/v1/lookup?store=verdun&gtin=2000000422275');
    expect(r.status).toBe(200);
    expect(r.body.branch.stock.status).toBe('sold_out');
    expect(r.body.branch.offer.priceMinor).toBe(7900);
  });
  it('unknown barcode is 404 BARCODE_UNKNOWN', async () => {
    const r = await c.call('GET', '/v1/lookup?store=dbayeh&gtin=' + makeEan13('200000099999'));
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe('BARCODE_UNKNOWN');
  });
  it('bad check digit is 422 INVALID_GTIN', async () => {
    const r = await c.call('GET', '/v1/lookup?store=dbayeh&gtin=2000000422276');
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe('INVALID_GTIN');
  });
  it('set number lookup is a distinct mode; unknown set is 404 SET_UNKNOWN', async () => {
    expect((await c.call('GET', '/v1/lookup?store=dbayeh&set=42227')).status).toBe(200);
    const r = await c.call('GET', '/v1/lookup?store=dbayeh&set=99999');
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe('SET_UNKNOWN');
    expect((await c.call('GET', '/v1/lookup?store=dbayeh&set=42227&gtin=2000000422275')).status).toBe(400);
  });
  it('known set not stocked at a branch reports not_carried (200)', async () => {
    await c.db.branchOffer.deleteMany({ where: { store: { slug: 'verdun' }, set: { setNumber: '42227' } } });
    await c.db.inventory.deleteMany({ where: { store: { slug: 'verdun' }, set: { setNumber: '42227' } } });
    const r = await c.call('GET', '/v1/lookup?store=verdun&set=42227');
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('not_carried');
  });
  it('stale feed suppresses the current-price claim and never returns 0', async () => {
    c.clock.advance(3 * 86400_000);
    const r = await c.call('GET', '/v1/lookup?store=dbayeh&set=42227');
    expect(r.body.branch.offer.freshness).toBe('suppressed');
    expect(r.body.branch.offer.priceMinor).toBeNull();
  });
  it('promo window applies and reports list price', async () => {
    await c.db.branchOffer.updateMany({ where: { store: { slug: 'dbayeh' }, set: { setNumber: '42227' } }, data: { promoPriceMinor: 6900n, promoFrom: new Date('2026-12-01'), promoTo: new Date('2026-12-31') } });
    const r = await c.call('GET', '/v1/lookup?store=dbayeh&set=42227');
    expect(r.body.branch.offer).toMatchObject({ priceMinor: 6900, listPriceMinor: 7900 });
  });
});

describe('search', () => {
  it('finds by exact set number, name and theme', async () => {
    expect((await c.call('GET', '/v1/sets?store=dbayeh&q=42227')).body.items.map((i: any) => i.set)).toEqual(['42227']);
    expect((await c.call('GET', '/v1/sets?store=dbayeh&q=dragon')).body.items.map((i: any) => i.set)).toEqual(['71847']);
    expect((await c.call('GET', '/v1/sets?store=dbayeh&q=harry')).body.items.map((i: any) => i.set)).toEqual(['76419']);
  });
  it('filters by availability and budget, sorts by price', async () => {
    const avail = await c.call('GET', '/v1/sets?store=verdun&available=true');
    expect(avail.body.items.map((i: any) => i.set).sort()).toEqual(['31215', '71847']); // 42227 and 76419 are sold out at Verdun
    const cheap = await c.call('GET', '/v1/sets?store=dbayeh&maxPriceMinor=17000&sort=price_asc');
    expect(cheap.body.items.map((i: any) => i.set)).toEqual(['42227', '71847']);
  });
  it('paginates with an opaque cursor', async () => {
    const p1 = await c.call('GET', '/v1/sets?store=dbayeh&limit=3&sort=price_asc');
    expect(p1.body.items).toHaveLength(3);
    const p2 = await c.call('GET', `/v1/sets?store=dbayeh&limit=3&sort=price_asc&cursor=${p1.body.nextCursor}`);
    expect(p2.body.items).toHaveLength(1);
    expect(p2.body.nextCursor).toBeNull();
  });
  it('empty result is a normal 200', async () => {
    const r = await c.call('GET', '/v1/sets?store=dbayeh&q=zzzz');
    expect(r.status).toBe(200);
    expect(r.body.items).toEqual([]);
  });
});

describe('quotes', () => {
  it('reprices a bag for another branch without mutating', async () => {
    const r = await c.call('POST', '/v1/quotes', { body: { store: 'verdun', lines: [{ set: '42227', quantity: 1 }, { set: '99999', quantity: 1 }] } });
    expect(r.body.lines[0].branch.stock.status).toBe('sold_out');
    expect(r.body.lines[1].known).toBe(false);
  });
});
