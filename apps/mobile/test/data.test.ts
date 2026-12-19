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

describe('search and repricing', () => {
  it('search by name/theme/number; budget excludes unknown prices; availability filters sold out', async () => {
    expect((await fixtureClient.search({ store: 'dbayeh', q: 'jeep' })).items.map((i) => i.set)).toEqual(['42227']);
    expect((await fixtureClient.search({ store: 'dbayeh', q: '7141' })).items).toHaveLength(0);
    expect((await fixtureClient.search({ store: 'dbayeh', q: 'ninjago' })).items[0]!.set).toBe('71847');
    expect((await fixtureClient.search({ store: 'dbayeh', maxPriceMinor: 10000 })).items.map((i) => i.set)).toEqual(['42227']);
    useScenario.getState().set('stale');
    expect((await fixtureClient.search({ store: 'dbayeh', maxPriceMinor: 99999999 })).items).toHaveLength(0);
    useScenario.getState().set('normal');
    const verdun = (await fixtureClient.search({ store: 'verdun', available: true })).items.map((i) => i.set);
    expect(verdun).toEqual(expect.arrayContaining(['31215', '71847'])); expect(verdun).not.toContain('42227'); expect(verdun).not.toContain('76419'); // sold out there
    const asc = (await fixtureClient.search({ store: 'dbayeh', sort: 'price_asc' })).items.map((i) => i.set);
    expect(asc[0]).toBe('42227');
  });
  it('bag quote drops sold-out lines and reports price changes', async () => {
    const line = { set: '42227', name: 'Jeep', theme: 'Technic', imageKey: 'jeep', priceMinor: 7500, currency: 'USD' };
    useBag.getState().clear(); useBag.getState().add('verdun', line);
    const ch = useBag.getState().applyQuote(await fixtureClient.quote('verdun', [{ set: '42227', quantity: 1 }]));
    expect(ch).toMatchObject([{ set: '42227', removed: true }]); expect(useBag.getState().lines).toHaveLength(0);
    useBag.getState().add('dbayeh', line);
    const ch2 = useBag.getState().applyQuote(await fixtureClient.quote('dbayeh', [{ set: '42227', quantity: 1 }]));
    expect(ch2).toMatchObject([{ was: 7500, now: 7900, removed: false }]); expect(useBag.getState().lines[0]!.priceMinor).toBe(7900);
  });
});
