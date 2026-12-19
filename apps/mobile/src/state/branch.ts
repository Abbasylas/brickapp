import { create } from 'zustand';
import { kv } from './kv';
type S = { store: string | null; setStore: (s: string) => void };
export const useBranch = create<S>((set) => ({ store: kv.get<string | null>('branch', null), setStore: (store) => { kv.set('branch', store); set({ store }); } }));
