/** Lebanese mobile numbers only for now. "03 123 456" and "71 123 456" both become +961…; a pasted "+961…" is kept. */
export function toE164(input: string): string {
  const t = input.trim();
  if (t.startsWith('+')) return '+' + t.replace(/\D/g, '');
  const d = t.replace(/\D/g, '').replace(/^00961/, '').replace(/^961/, '').replace(/^0/, '');
  return '+961' + d;
}
