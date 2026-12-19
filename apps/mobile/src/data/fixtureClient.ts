import { DEMO_SETS, DEMO_STORES, DEMO_CURRENCY, normalizeGtin, type DemoSet } from '@brick/contracts';
import { ClientError, type BranchView, type DataClient, type LookupResult, type SetSummary } from './types';
import { useScenario } from './scenario';

const abortErr = () => Object.assign(new Error('aborted'), { name: 'AbortError' });
const NOW = () => new Date().toISOString();
const STOCK_LOW = 2;

function view(d: DemoSet, i: number, scenario: string): BranchView {
  const n = scenario === 'sold_out' ? 0 : d.onHand[i]!;
  const stale = scenario === 'stale';
  return {
    carried: !(scenario === 'not_carried' && i === 0),
    stock: { status: n <= 0 ? 'sold_out' : n <= STOCK_LOW ? 'low_stock' : 'in_stock', observedAt: NOW() },
    // A stale feed suppresses the price: unknown, not zero.
    offer: { priceMinor: stale ? null : d.priceMinor, currency: DEMO_CURRENCY, version: 1, observedAt: stale ? new Date(Date.now() - 36 * 3600e3).toISOString() : NOW(), freshness: stale ? 'suppressed' : 'current' },
  };
}
function result(d: DemoSet, store: string, gtin14: string | null, scenario: string): LookupResult {
  const idx = Math.max(0, DEMO_STORES.findIndex((s) => s.slug === store));
  const stores = DEMO_STORES.map((s, i) => ({ store: s.slug, name: s.name, branch: view(d, i, scenario) }));
  const branch = view(d, idx, scenario);
  return { gtin14, set: d.set, name: d.name, theme: d.theme, imageKey: d.art, status: branch.carried ? 'carried' : 'not_carried', branch, stores };
}
function gate(signal?: AbortSignal) {
  const sc = useScenario.getState().scenario;
  if (signal?.aborted) throw abortErr();
  if (sc === 'offline') throw new ClientError('OFFLINE');
  if (sc === 'authority_down') throw new ClientError('PRICE_AUTHORITY_UNAVAILABLE');
  return sc;
}
const delay = (signal?: AbortSignal) => new Promise<void>((res, rej) => { const t = setTimeout(res, 250); signal?.addEventListener('abort', () => { clearTimeout(t); rej(abortErr()); }); });

const norm = (x: string) => x.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, '');
export const fixtureClient: DataClient = {
  async search(p, signal) {
    await delay(signal); const sc = gate(signal); const idx = Math.max(0, DEMO_STORES.findIndex((s) => s.slug === p.store));
    let rows: SetSummary[] = DEMO_SETS.map((d) => ({ set: d.set, name: d.name, theme: d.theme, pieces: d.pieces, minAge: d.age, imageKey: d.art, branch: view(d, idx, sc) }));
    const q = p.q ? norm(p.q) : '';
    if (q) rows = rows.filter((r) => norm(r.name).includes(q) || norm(r.theme).includes(q) || r.set.startsWith(q));
    if (p.theme) rows = rows.filter((r) => r.theme === p.theme);
    if (p.maxPriceMinor) rows = rows.filter((r) => r.branch.offer?.priceMinor != null && r.branch.offer.priceMinor <= p.maxPriceMinor!); // unknown price never matches a budget
    if (p.available) rows = rows.filter((r) => r.branch.carried && r.branch.stock.status !== 'sold_out');
    const pr = (r: SetSummary) => r.branch.offer?.priceMinor ?? Number.POSITIVE_INFINITY;
    if (p.sort === 'price_asc') rows.sort((a, b) => pr(a) - pr(b)); else if (p.sort === 'price_desc') rows.sort((a, b) => (pr(b) === Infinity ? -1 : pr(b)) - (pr(a) === Infinity ? -1 : pr(a)));
    return { total: rows.length, items: rows };
  },
  async quote(store, lines, signal) {
    await delay(signal); const sc = gate(signal); const idx = Math.max(0, DEMO_STORES.findIndex((s) => s.slug === store));
    return { store, lines: lines.map((l) => { const d = DEMO_SETS.find((x) => x.set === l.set); return d ? { set: l.set, quantity: l.quantity, known: true, name: d.name, imageKey: d.art, branch: view(d, idx, sc) } : { set: l.set, quantity: l.quantity, known: false }; }) };
  },
  async stores() { return DEMO_STORES.map((s) => ({ ...s })); },
  async lookupByGtin(store, raw, signal) {
    const g = normalizeGtin(raw);
    if (!g.ok) throw new ClientError('INVALID_GTIN');
    await delay(signal); const sc = gate(signal);
    const d = DEMO_SETS.find((x) => normalizeGtin(x.gtin13).ok && (normalizeGtin(x.gtin13) as { gtin14: string }).gtin14 === g.gtin14);
    if (!d || sc === 'unknown') throw new ClientError('BARCODE_UNKNOWN');
    return result(d, store, g.gtin14, sc);
  },
  async lookupBySet(store, set, signal) {
    await delay(signal); const sc = gate(signal);
    const d = DEMO_SETS.find((x) => x.set === set);
    if (!d || sc === 'unknown') throw new ClientError('SET_UNKNOWN');
    return result(d, store, null, sc);
  },
};
export const fixtureExtras = (set: string) => { const d = DEMO_SETS.find((x) => x.set === set); return d ? { pieces: d.pieces, minAge: d.age } : { pieces: null, minAge: null }; };
