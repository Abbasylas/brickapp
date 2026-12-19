import { describe, expect, it } from 'vitest';
import { normalizeGtin } from './gtin';
import { DEMO_SETS } from './fixtures/demo';

describe('normalizeGtin', () => {
  it('accepts the demo barcode and pads to GTIN-14', () => {
    expect(normalizeGtin('2000000422275')).toEqual({ ok: true, gtin14: '02000000422275' });
  });
  it('fixture generated for 42227 matches the SVG barcode', () => {
    expect(DEMO_SETS[0]!.gtin13).toBe('2000000422275');
  });
  it('rejects a wrong check digit', () => {
    expect(normalizeGtin('2000000422276')).toEqual({ ok: false, reason: 'bad_check_digit' });
  });
  it('rejects bad length and non-digits', () => {
    expect(normalizeGtin('12345')).toEqual({ ok: false, reason: 'bad_length' });
    expect(normalizeGtin('20000004222a5')).toEqual({ ok: false, reason: 'not_digits' });
  });
  it('UPC-A and its iOS EAN-13 form normalize identically', () => {
    const upc = '036000291452';
    const ean = '0036000291452';
    expect(normalizeGtin(upc)).toEqual(normalizeGtin(ean));
  });
  it('keeps leading zeros (string identifiers)', () => {
    const r = normalizeGtin('0036000291452');
    expect(r.ok && r.gtin14).toBe('00036000291452');
  });
  it('every fixture GTIN is valid', () => {
    for (const x of DEMO_SETS) expect(normalizeGtin(x.gtin13).ok).toBe(true);
  });
});
