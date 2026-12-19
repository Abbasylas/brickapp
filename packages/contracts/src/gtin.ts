/** GTIN helpers. Identifiers are always strings: leading zeros matter. */

export type GtinResult =
  | { ok: true; gtin14: string }
  | { ok: false; reason: 'not_digits' | 'bad_length' | 'bad_check_digit' };

export function checkDigit(body: string): number {
  // body = digits without the check digit; weights alternate 3,1 from the right.
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const d = body.charCodeAt(body.length - 1 - i) - 48;
    sum += d * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

/** Validate length (8, 12, 13, 14) and check digit, then pad to GTIN-14. */
export function normalizeGtin(raw: string): GtinResult {
  const s = raw.trim();
  if (!/^\d+$/.test(s)) return { ok: false, reason: 'not_digits' };
  if (![8, 12, 13, 14].includes(s.length)) return { ok: false, reason: 'bad_length' };
  const expected = checkDigit(s.slice(0, -1));
  if (expected !== s.charCodeAt(s.length - 1) - 48) return { ok: false, reason: 'bad_check_digit' };
  return { ok: true, gtin14: s.padStart(14, '0') };
}

/** Build a valid EAN-13 from a 12-digit body (used for synthetic fixtures). */
export function makeEan13(body12: string): string {
  if (!/^\d{12}$/.test(body12)) throw new Error('body must be 12 digits');
  return body12 + checkDigit(body12);
}
