import { create } from 'zustand';
/** The scanner hands a scanned code back to Shelf Hunt through here (then closes). */
export const useHuntInbox = create<{ gtin: string | null; push: (g: string) => void; clear: () => void }>((set) => ({ gtin: null, push: (gtin) => set({ gtin }), clear: () => set({ gtin: null }) }));
