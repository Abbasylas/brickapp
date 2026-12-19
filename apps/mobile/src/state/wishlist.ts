import { create } from 'zustand';
import { kv } from './kv';
type S = { sets: string[]; has: (s: string) => boolean; toggle: (s: string) => void };
/** Guest wishlist is local. It's merged into the member's list by set number at sign-in (POST /v1/me/wishes/merge). */
export const useWishlist = create<S>((set, get) => ({
  sets: kv.get<string[]>('wishlist', []),
  has: (s) => get().sets.includes(s),
  toggle: (s) => { const sets = get().sets.includes(s) ? get().sets.filter((x) => x !== s) : [...get().sets, s]; kv.set('wishlist', sets); set({ sets }); },
}));
