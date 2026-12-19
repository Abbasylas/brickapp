import { kv } from './kv';
type Snap = { key: string; sig: string };
const rand = () => Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
/**
 * One Idempotency-Key per (store + lines) snapshot, persisted so a retry after a timeout or app restart reuses it.
 * Cleared on any terminal answer (created, or a definitive refusal); a changed bag gets a new key.
 */
export function keyFor(store: string, lines: { set: string; quantity: number; offerVersion: number }[]): string {
  const sig = JSON.stringify({ store, l: [...lines].sort((a, b) => a.set.localeCompare(b.set)) });
  const cur = kv.get<Snap | null>('reserve_key', null);
  if (cur && cur.sig === sig) return cur.key;
  const next = { key: rand(), sig }; kv.set('reserve_key', next); return next.key;
}
export const clearKey = () => kv.set('reserve_key', null);
