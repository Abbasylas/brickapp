export type Money = { priceMinor: number; currency: string };

/** Integer minor units -> display string. Never call with an unknown price. */
export function formatMoney(m: Money, locale = 'en-US'): string {
  const digits = m.currency === 'LBP' ? 0 : 2;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: m.currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(m.priceMinor / 10 ** digits);
}
