import Storage from 'expo-sqlite/kv-store';
export const kv = {
  get<T>(k: string, fallback: T): T { try { const v = Storage.getItemSync(k); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; } },
  set(k: string, v: unknown) { try { Storage.setItemSync(k, JSON.stringify(v)); } catch { /* storage full: keep running */ } },
};
