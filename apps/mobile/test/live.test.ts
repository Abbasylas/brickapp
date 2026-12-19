import { describe, expect, it } from 'vitest';
import { makeApiClient } from '../src/data/apiClient';
import { fixtureClient } from '../src/data/fixtureClient';
const url = process.env.LIVE_API_URL;
describe.skipIf(!url)('live API contract', () => {
  const live = makeApiClient(url!);
  it('lookup, search and quote have the same shape and facts as the fixture client', async () => {
    const a = await live.lookupByGtin('dbayeh', '2000000422275'), b = await fixtureClient.lookupByGtin('dbayeh', '2000000422275');
    expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort());
    expect(a.branch.offer?.priceMinor).toBe(b.branch.offer?.priceMinor);
    const by = (r: typeof a) => Object.fromEntries(r.stores.map((s) => [s.store, s.branch.stock.status]));
    expect(by(a)).toEqual(by(b));
    const sa = await live.search({ store: 'dbayeh', q: 'jeep' }); expect(sa.items[0]!.set).toBe('42227');
    const q = await live.quote('verdun', [{ set: '42227', quantity: 1 }]); expect(q.lines[0]!.branch?.stock.status).toBe('sold_out');
    await expect(live.lookupByGtin('dbayeh', '5449000000996')).rejects.toMatchObject({ code: 'BARCODE_UNKNOWN' });
    await expect(live.lookupByGtin('dbayeh', '2000000422276')).rejects.toMatchObject({ code: 'INVALID_GTIN' });
  });
});
