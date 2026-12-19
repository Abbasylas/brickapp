declare module '*.png' { const v: number; export default v; }
declare const __DEV__: boolean;

// Minimal DOM globals used only by the react-native-web preview (kv.web.ts).
declare const localStorage: { getItem(k: string): string | null; setItem(k: string, v: string): void };
