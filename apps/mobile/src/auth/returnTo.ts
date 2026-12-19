/** Only internal app paths are accepted as a return target: no schemes, no protocol-relative paths, no traversal. */
const ROOTS = new Set(['bag', 'set', 'wishlist', '(tabs)', 'reservation', 'scan', 'play', 'me', 'stores']);
export function safeReturnTo(v: string | undefined | null, fallback = '/(tabs)'): string {
  if (!v || typeof v !== 'string' || v.length > 200) return fallback;
  if (!v.startsWith('/') || v.startsWith('//') || v.includes('\\') || v.includes('..') || /[\s:@]/.test(v.replace(/\?.*$/, ''))) return fallback;
  if (!/^\/[A-Za-z0-9_\-/()[\].?=&%]*$/.test(v)) return fallback;
  return ROOTS.has(v.split(/[/?]/)[1] ?? '') ? v : fallback;
}
