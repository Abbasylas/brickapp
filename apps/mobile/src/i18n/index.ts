import { I18nManager } from 'react-native';
import { create } from 'zustand';
import { kv } from '../state/kv';
import { AR } from './ar';

export type Lang = 'en' | 'ar';
export const useLang = create<{ lang: Lang; setLang: (l: Lang) => void }>((set) => ({ lang: kv.get<Lang>('lang', 'en'), setLang: (lang) => { kv.set('lang', lang); set({ lang }); } }));

/** Translate by English source string. Unknown strings fall back to English, never to a blank. */
export function tr(en: string): string { return useLang.getState().lang === 'ar' ? AR[en] ?? en : en; }
export const useTr = () => { const lang = useLang((s) => s.lang); return (en: string) => (lang === 'ar' ? AR[en] ?? en : en); };

/**
 * React Native reads RTL only at startup, so a language change needs a restart. Called once, before the first render.
 * Returns true when the native direction already matches the chosen language.
 */
export function applyDirection(): boolean {
  const rtl = useLang.getState().lang === 'ar';
  if (typeof document !== 'undefined') document.documentElement.dir = rtl ? 'rtl' : 'ltr'; // web preview only
  I18nManager.allowRTL(true);
  if (I18nManager.isRTL !== rtl) { I18nManager.forceRTL(rtl); return false; }
  return true;
}
export const isRTL = () => I18nManager.isRTL;
