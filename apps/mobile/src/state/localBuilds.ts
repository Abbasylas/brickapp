import { create } from 'zustand';
import { kv } from './kv';

export type LocalBuild = { id: string; set: string; name: string; imageKey: string | null; status: 'building' | 'complete'; currentBag: number; totalBags: number };
type S = { items: LocalBuild[]; add: (b: Omit<LocalBuild, 'id' | 'status' | 'currentBag'>) => 'ok' | 'duplicate'; patch: (id: string, p: Partial<Pick<LocalBuild, 'currentBag' | 'status'>>) => void; remove: (id: string) => void; clear: () => void };
const save = (items: LocalBuild[]) => { kv.set('localBuilds', items); return { items }; };
/** Guest collection lives on the phone. It is uploaded only when the guest joins Brick Club (see session.ts). */
export const useLocalBuilds = create<S>((set, get) => ({
  items: kv.get<LocalBuild[]>('localBuilds', []),
  add: (b) => {
    if (get().items.some((x) => x.set === b.set)) return 'duplicate';
    const id = `local-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    set(save([...get().items, { ...b, id, status: 'building', currentBag: 0 }])); return 'ok';
  },
  patch: (id, p) => set(save(get().items.map((x) => {
    if (x.id !== id) return x;
    const n = { ...x, ...p }; n.currentBag = Math.max(0, Math.min(n.totalBags, n.currentBag)); return n;
  }))),
  remove: (id) => set(save(get().items.filter((x) => x.id !== id))),
  clear: () => set(save([])),
}));
