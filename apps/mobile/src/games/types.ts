export type Awards = { xp: number; badges: string[] };
export type MatchView = { sessionId: string; status: 'active' | 'complete'; moves: number; awaitingContinue: boolean; xpEligible: boolean; faceUp: { index: number; symbol: string; matched: boolean }[]; awards?: Awards };
export interface MatchDriver { start(): Promise<MatchView>; flip(index: number): Promise<MatchView>; next(): Promise<MatchView> }
export type HuntView = { sessionId: string; status: 'active' | 'complete'; total: number; found: number; clue: { number: number; text: string; hint: string | null } | null; correct?: boolean; awards?: Awards };
export interface HuntDriver { start(): Promise<HuntView>; answer(a: { gtin?: string; set?: string }): Promise<HuntView> }
export type Progress = { xp: number; level: number; levelStartXp: number; nextLevelXp: number | null; levelProgress: number; badges: string[] };
export const BADGES: { key: string; title: string; how: string; art: string }[] = [
  { key: 'first-match', title: 'First match', how: 'Finish a Brick Match board.', art: 'controller' },
  { key: 'first-clue', title: 'First clue', how: 'Solve a Shelf Hunt clue.', art: 'castle' },
  { key: 'full-hunt', title: 'Full hunt', how: 'Complete every clue in a hunt.', art: 'trophy' },
];
