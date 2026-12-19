import { create } from 'zustand';
import { kv } from './kv';
export type BagLine = { set: string; name: string; theme: string; imageKey: string | null; quantity: number; priceMinor: number | null; currency: string };
export const MAX_PER_SET = 3;
export type Repriced = { set: string; name: string; was: number | null; now: number | null; stock: string; removed: boolean };
type S = { store: string | null; lines: BagLine[]; add: (store: string, l: Omit<BagLine, 'quantity'>) => 'added' | 'max' | 'other_branch'; setQty: (set: string, q: number) => void; remove: (set: string) => void; clear: () => void; applyQuote: (q: import('../data').Quote) => Repriced[] };
const load = () => kv.get<{ store: string | null; lines: BagLine[] }>('bag', { store: null, lines: [] });
const save = (s: { store: string | null; lines: BagLine[] }) => kv.set('bag', { store: s.store, lines: s.lines });

/** The bag belongs to one branch. Prices here are snapshots for display; checkout reprices on the server. */
export const useBag = create<S>((set, get) => ({
  ...load(),
  add: (store, l) => {
    const cur = get();
    if (cur.lines.length && cur.store !== store) return 'other_branch';
    const ex = cur.lines.find((x) => x.set === l.set);
    if (ex && ex.quantity >= MAX_PER_SET) return 'max';
    const lines = ex ? cur.lines.map((x) => (x.set === l.set ? { ...x, quantity: x.quantity + 1 } : x)) : [...cur.lines, { ...l, quantity: 1 }];
    set({ store, lines }); save({ store, lines }); return 'added';
  },
  setQty: (s, q) => { const lines = get().lines.map((x) => (x.set === s ? { ...x, quantity: Math.min(MAX_PER_SET, Math.max(1, q)) } : x)); set({ lines }); save({ store: get().store, lines }); },
  remove: (s) => { const lines = get().lines.filter((x) => x.set !== s); const store = lines.length ? get().store : null; set({ lines, store }); save({ store, lines }); },
  /** Applies a server quote: updates prices, drops lines the branch doesn't carry or has sold out, and reports what changed. */
  applyQuote: (q) => {
    const changes: Repriced[] = []; const lines: BagLine[] = [];
    for (const l of get().lines) {
      const ql = q.lines.find((x) => x.set === l.set);
      if (!ql || !ql.known || !ql.branch) { lines.push(l); continue; }
      const b = ql.branch, now = b.offer?.priceMinor ?? null;
      if (!b.carried || b.stock.status === 'sold_out') { changes.push({ set: l.set, name: l.name, was: l.priceMinor, now, stock: b.stock.status, removed: true }); continue; }
      if (now !== l.priceMinor) changes.push({ set: l.set, name: l.name, was: l.priceMinor, now, stock: b.stock.status, removed: false });
      lines.push({ ...l, priceMinor: now });
    }
    const store = lines.length ? get().store : null; set({ lines, store }); save({ store, lines }); return changes;
  },
  clear: () => { set({ lines: [], store: null }); save({ lines: [], store: null }); },
}));
