// Pure game rules shared by the API (authoritative) and the app (guest/offline practice). No Node or RN imports.
export const SYMBOLS = ['jeep', 'dragon', 'sunflowers', 'castle', 'trophy', 'controller'] as const;
export const LEVEL_THRESHOLDS = [0, 100, 250, 500] as const;
export const XP_DAILY_MATCH = 20;
export const XP_HUNT = 30;

/** cyrb128-style string hash → 32-bit seed. Deterministic everywhere (no crypto dependency). */
function seed32(s: string): number {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < s.length; i++) { const k = s.charCodeAt(i); h1 = h2 ^ Math.imul(h1 ^ k, 597399067); h2 = h3 ^ Math.imul(h2 ^ k, 2869860233); h3 = h4 ^ Math.imul(h3 ^ k, 951274213); h4 = h1 ^ Math.imul(h4 ^ k, 2716044179); }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067); h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  return (h1 ^ h2 ^ h3 ^ h4) >>> 0;
}
export function seededRng(seed: string) {
  let a = seed32(seed);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** 3x4 board: six symbols twice, shuffled deterministically from the seed. */
export function matchLayout(seed: string): string[] {
  const rnd = seededRng(seed), a = [...SYMBOLS, ...SYMBOLS] as string[];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}

export type MatchState = { open: number[]; matched: number[]; moves: number; awaitingContinue: boolean };
export const newMatchState = (): MatchState => ({ open: [], matched: [], moves: 0, awaitingContinue: false });
export type MatchMove = { type: 'flip'; index: number } | { type: 'continue' };
export class IllegalMove extends Error {}

/** Pure reducer. Anything not allowed throws IllegalMove (double taps, flipping while a mismatch is showing, etc). */
export function applyMatch(layout: string[], s: MatchState, m: MatchMove): MatchState {
  if (m.type === 'continue') {
    if (!s.awaitingContinue) throw new IllegalMove('nothing to continue');
    return { ...s, open: [], awaitingContinue: false };
  }
  if (s.awaitingContinue) throw new IllegalMove('resolve the mismatch first');
  if (!Number.isInteger(m.index) || m.index < 0 || m.index >= layout.length) throw new IllegalMove('no such tile');
  if (s.matched.includes(m.index) || s.open.includes(m.index)) throw new IllegalMove('tile already face up');
  const open = [...s.open, m.index];
  if (open.length < 2) return { ...s, open };
  const [a, b] = open as [number, number];
  if (layout[a] === layout[b]) return { open: [], matched: [...s.matched, a, b], moves: s.moves + 1, awaitingContinue: false };
  return { ...s, open, moves: s.moves + 1, awaitingContinue: true };
}
export const matchComplete = (layout: string[], s: MatchState) => s.matched.length === layout.length;

export function levelFor(xp: number) {
  let i = 0;
  for (let k = 0; k < LEVEL_THRESHOLDS.length; k++) if (xp >= LEVEL_THRESHOLDS[k]!) i = k;
  const floor = LEVEL_THRESHOLDS[i]!, next = LEVEL_THRESHOLDS[i + 1] ?? null;
  return { level: i + 1, floor, nextAt: next, progress: next === null ? 1 : (xp - floor) / (next - floor) };
}
