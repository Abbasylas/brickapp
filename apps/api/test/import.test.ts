import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { makeEan13 } from '@brick/contracts';
import { boot, type Ctx } from './helpers.js';
import { importCatalogCsv, parseCsv } from '../src/catalog/import.js';
import { ErrorFilter } from '../src/common/errors.js';

let c: Ctx;
beforeAll(async () => { c = await boot(); });
afterAll(async () => { await c.close(); });
beforeEach(async () => { await c.reset(); });

const H = 'set_number,theme,name_en,name_ar,pieces,min_age,gtin,image_key';
const g = (n: string) => makeEan13('2000000' + n);

describe('catalog CSV import', () => {
  it('parses quoted commas and newlines', () => {
    expect(parseCsv('a,"b,c","d ""e"""\n1,2,3\r\n')).toEqual([['a', 'b,c', 'd "e"'], ['1', '2', '3']]);
  });

  it('dry run reports without writing; apply is idempotent by file digest', async () => {
    const csv = [H, `10001,City,"Fire Truck, Large",,500,6,${g('10001')},fire`, `10002,City,Police Car,,,,${g('10002')},`].join('\n');
    const dry = await importCatalogCsv(c.db, csv);
    expect(dry).toMatchObject({ dryRun: true, rows: 2, created: 2, missingPhotos: ['10002'] });
    expect(await c.db.productSet.count({ where: { setNumber: '10001' } })).toBe(0);
    const applied = await importCatalogCsv(c.db, csv, { dryRun: false });
    expect(applied.created).toBe(2);
    expect((await c.db.setText.findFirstOrThrow({ where: { set: { setNumber: '10001' }, locale: 'en' } })).name).toBe('Fire Truck, Large');
    expect((await importCatalogCsv(c.db, csv, { dryRun: false })).alreadyImported).toBe(true);
    expect(await c.db.productSet.count({ where: { setNumber: '10001' } })).toBe(1);
    // and the new barcode resolves through the public lookup
    expect((await c.call('GET', `/v1/lookup?store=dbayeh&gtin=${g('10001')}`)).status).toBe(200);
  });

  it('rejects bad headers, bad check digits, duplicate GTINs and GTINs owned by another set', async () => {
    expect((await importCatalogCsv(c.db, 'a,b\n1,2')).rejected[0]!.reason).toMatch(/header/);
    const csv = [H, `10003,City,A,,,,${g('10003')},x`, `10004,City,B,,,,${g('10003')},x`, `10005,City,C,,,,2000000100056,x`, `10006,City,D,,,,2000000422275,x`].join('\n');
    const r = await importCatalogCsv(c.db, csv);
    const reasons = r.rejected.map((x) => x.reason).join(' | ');
    expect(reasons).toMatch(/duplicate gtin/); expect(reasons).toMatch(/bad_check_digit/); expect(reasons).toMatch(/already belongs to set 42227/);
    expect(r.rows).toBe(1);
  });
});

describe('database outage', () => {
  it('maps connection failures to 503, not 500/404, and names the price authority on catalog routes', () => {
    const f = new ErrorFilter();
    const run = (path: string, err: unknown) => { let out: { s?: number; b?: any } = {}; f.catch(err, { switchToHttp: () => ({ getResponse: () => ({ status: (s: number) => ({ json: (b: unknown) => { out = { s, b }; } }) }), getRequest: () => ({ headers: {}, path }) }) } as never); return out; };
    const down = Object.assign(new Error("Can't reach database server"), { name: 'PrismaClientInitializationError' });
    expect(run('/v1/lookup', down)).toMatchObject({ s: 503, b: { error: { code: 'PRICE_AUTHORITY_UNAVAILABLE' } } });
    expect(run('/v1/me/alerts', down)).toMatchObject({ s: 503, b: { error: { code: 'INTERNAL' } } });
    expect(run('/v1/lookup', Object.assign(new Error('x'), { code: 'P2024' })).s).toBe(503);
    expect(run('/v1/lookup', new Error('boom')).s).toBe(500);
  });
});
