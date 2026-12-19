import { create } from 'zustand';
import type { SearchParams } from '../data';
export type Filters = Omit<SearchParams, 'store'>;
/** Kept in memory so filters (and the list's place) survive going into a set and back. */
export const useFilters = create<{ f: Filters; set: (p: Partial<Filters>) => void; clear: () => void }>((set) => ({ f: {}, set: (p) => set((s) => ({ f: { ...s.f, ...p } })), clear: () => set({ f: {} }) }));
export const activeCount = (f: Filters) => [f.theme, f.maxPriceMinor, f.available, f.sort].filter(Boolean).length;
