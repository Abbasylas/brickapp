import { beforeEach, describe, expect, it } from 'vitest';
import { fixtureClient } from '../src/data/fixtureClient';
import { useScenario } from '../src/data/scenario';
import { ClientError } from '../src/data/types';
import { useBag, MAX_PER_SET } from '../src/state/bag';

const JEEP = '2000000422275';
beforeEach(() => useScenario.getState().set('normal'));
const code = async (p: Promise<unknown>) => p.then(() => 'ok', (e) => (e as ClientError).code);

describe('fixture client matches the API semantics', () => {
  it('Dbayeh in stock, Achrafieh low, Verdun sold out, USD 79.00', async () => {
    const r = await fixtureClient.lookupByGtin('dbayeh', JEEP);
    expect(r.branch.offer?.priceMinor).toBe(7900);
    expect(Object.fromEntries(r.stores.map((s) => [s.store, s.branch.stock.status]))).toEqual({ dbayeh: 'in_stock', achrafieh: 'low_stock', verdun: 'sold_out' });
  });
  it('UPC-A read as EAN-13 and the zero-padded GTIN-14 resolve to the same set', async () => {
    expect((await fixtureClient.lookupByGtin('dbayeh', '02000000422275')).set).toBe('42227');
  });
  it('rejects a bad check digit before any lookup, and unknown barcode/set are not-found', async () => {
    expect(await code(fixtureClient.lookupByGtin('dbayeh', '2000000422276'))).toBe('INVALID_GTIN');
    expect(await code(fixtureClient.lookupByGtin('dbayeh', '5449000000996'))).toBe('BARCODE_UNKNOWN');
    expect(await code(fixtureClient.lookupBySet('dbayeh', '99999'))).toBe('SET_UNKNOWN');
  });
  it('offline and authority-down are errors, never "unknown"', async () => {
    useScenario.getState().set('offline'); expect(await code(fixtureClient.lookupBySet('dbayeh', '42227'))).toBe('OFFLINE');
    useScenario.getState().set('authority_down'); expect(await code(fixtureClient.lookupBySet('dbayeh', '42227'))).toBe('PRICE_AUTHORITY_UNAVAILABLE');
  });
  it('stale suppresses the price to null, not 0; sold_out and not_carried are 200 states', async () => {
    useScenario.getState().set('stale'); const s = await fixtureClient.lookupBySet('dbayeh', '42227');
    expect(s.branch.offer?.priceMinor).toBeNull(); expect(s.branch.offer?.freshness).toBe('suppressed');
    useScenario.getState().set('sold_out'); expect((await fixtureClient.lookupBySet('dbayeh', '42227')).branch.stock.status).toBe('sold_out');
    useScenario.getState().set('not_carried'); expect((await fixtureClient.lookupBySet('dbayeh', '42227')).status).toBe('not_carried');
  });
  it('a cancelled lookup rejects with AbortError', async () => {
    const ac = new AbortController(); const p = fixtureClient.lookupBySet('dbayeh', '42227', ac.signal); ac.abort();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('bag', () => {
  const line = { set: '42227', name: 'Jeep', theme: 'Technic', imageKey: 'jeep', priceMinor: 7900, currency: 'USD' };
  beforeEach(() => useBag.getState().clear());
  it('caps quantity per set and refuses another branch', () => {
    const b = useBag.getState();
    for (let i = 0; i < MAX_PER_SET; i++) expect(b.add('dbayeh', line)).toBe('added');
    expect(useBag.getState().add('dbayeh', line)).toBe('max');
    expect(useBag.getState().add('verdun', { ...line, set: '71847' })).toBe('other_branch');
    expect(useBag.getState().lines[0]!.quantity).toBe(3);
  });
  it('emptying the bag frees the branch', () => {
    useBag.getState().add('dbayeh', line); useBag.getState().remove('42227');
    expect(useBag.getState().store).toBeNull(); expect(useBag.getState().add('verdun', line)).toBe('added');
  });
});
