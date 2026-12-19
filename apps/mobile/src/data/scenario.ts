import { create } from 'zustand';
export type Scenario = 'normal' | 'unknown' | 'not_carried' | 'stale' | 'sold_out' | 'authority_down' | 'offline' | 'camera_denied';
export const SCENARIOS: Scenario[] = ['normal', 'unknown', 'not_carried', 'stale', 'sold_out', 'authority_down', 'offline', 'camera_denied'];
/** Dev-only simulations. In release builds (__DEV__ false) the value is pinned to 'normal' and the UI is not mounted. */
export const useScenario = create<{ scenario: Scenario; set: (s: Scenario) => void }>((set) => ({
  scenario: 'normal', set: (scenario) => set({ scenario: __DEV__ ? scenario : 'normal' }),
}));
