import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max';

export type PhoneOk = { ok: true; e164: string; masked: string; last2: string; country: string };
export type PhoneResult = PhoneOk | { ok: false };

/** Normalise server-side to E.164. Only MOBILE numbers from allowed countries (blocks premium-rate pumping). */
export function normalizePhone(input: string, allowed: string[], defaultCountry: CountryCode = 'LB'): PhoneResult {
  const p = parsePhoneNumberFromString(input.trim(), defaultCountry);
  if (!p || !p.isValid()) return { ok: false };
  const type = p.getType();
  if (type !== 'MOBILE' && type !== 'FIXED_LINE_OR_MOBILE') return { ok: false };
  if (!p.country || !allowed.includes(p.country)) return { ok: false };
  const nat = p.nationalNumber;
  return { ok: true, e164: p.number, last2: nat.slice(-2), country: p.country, masked: `+${p.countryCallingCode} ${nat.slice(0, 2)} ••• •${nat.slice(-2)}` };
}
