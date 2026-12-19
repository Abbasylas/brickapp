import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { authClient } from './index';
import { AuthError, type Member, type Tokens } from './types';
import { kv } from '../state/kv';
import { useWishlist } from '../state/wishlist';
import { useLocalBuilds } from '../state/localBuilds';

/** Uploads the guest shelf once. Items the server rejects stay on the phone; accepted ones are removed locally. */
async function mergeLocalBuilds(): Promise<void> {
  const { memberCall } = await import('../member/api'); // lazy: member/api imports this module
  const lb = useLocalBuilds.getState();
  for (const b of lb.items) {
    try { await memberCall('POST', '/v1/me/builds', { set: b.set, totalBags: b.totalBags, currentBag: b.currentBag }); lb.remove(b.id); } catch { /* keep it locally */ }
  }
}

const RK = 'refresh_token';
/** Refresh token store. Native: Keychain/Keystore via SecureStore. Where that is unavailable (web preview) it falls back to memory for this run only. */
let memRt: string | null = null;
const rtGet = async () => (await SecureStore.getItemAsync(RK).catch(() => null)) ?? memRt;
const rtSet = async (v: string) => { try { await SecureStore.setItemAsync(RK, v, OPTS); memRt = null; } catch { memRt = v; } };
const rtDel = async () => { memRt = null; await rtDel(); };
const OPTS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

/** Random per-install id (not a secret, not hardware-derived). Used to bind OTP challenges to this device. */
export function deviceId(): string {
  let d = kv.get<string | null>('device_id', null);
  if (!d) { d = Array.from({ length: 24 }, () => Math.floor(Math.random() * 16).toString(16)).join(''); kv.set('device_id', d); }
  return d;
}

type S = { status: 'loading' | 'guest' | 'member'; member: Member | null; access: string | null; boot: () => Promise<void>; signIn: (t: Tokens & { member: Member }) => Promise<void>; signOut: () => Promise<void>; getAccess: () => Promise<string>; setMember: (m: Member) => void };
let refreshing: Promise<string> | null = null; // single flight: concurrent 401s share one refresh (refresh tokens rotate)

export const useSession = create<S>((set, get) => ({
  status: 'loading', member: null, access: null,
  async boot() {
    const rt = await rtGet();
    if (!rt) return set({ status: 'guest' });
    try { await get().getAccess(); set({ member: await authClient.me(get().access!), status: 'member' }); }
    catch (e) { if (e instanceof AuthError && e.code === 'OFFLINE') return set({ status: 'guest' }); await get().signOut(); }
  },
  async signIn(t) {
    await rtSet(t.refreshToken);
    set({ status: 'member', member: t.member, access: t.accessToken });
    const sets = useWishlist.getState().sets; if (sets.length) await authClient.mergeWishes(t.accessToken, sets).catch(() => {}); // guest list merges by set number; nothing is lost on failure
    await mergeLocalBuilds(); // guest collection uploads once, only after sign-in
  },
  async signOut() {
    const { access } = get(); const rt = await rtGet();
    if (access && rt) await authClient.logout(access, rt).catch(() => {});
    await rtDel();
    set({ status: 'guest', member: null, access: null });
  },
  async getAccess() {
    refreshing ??= (async () => {
      try {
        const rt = await rtGet(); if (!rt) throw new AuthError('UNAUTHORIZED');
        const t = await authClient.refresh(rt);
        await rtSet(t.refreshToken); set({ access: t.accessToken }); return t.accessToken;
      } finally { refreshing = null; }
    })();
    return refreshing;
  },
  setMember: (member) => set({ member }),
}));
