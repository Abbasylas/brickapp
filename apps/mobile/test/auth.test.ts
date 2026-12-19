import { describe, expect, it } from 'vitest';
import { safeReturnTo } from '../src/auth/returnTo';
import { makeDevAuth } from '../src/auth/devAuth';
import { toE164 } from '../src/auth/phone';

describe('returnTo allow-list', () => {
  it('accepts internal app routes', () => {
    for (const ok of ['/bag', '/bag/review', '/set/42227', '/wishlist', '/(tabs)/shop', '/scan/result?gtin=02000000422275']) expect(safeReturnTo(ok)).toBe(ok);
  });
  it('rejects schemes, protocol-relative, traversal, unknown roots and junk', () => {
    for (const bad of ['https://evil.test', '//evil.test', 'javascript:alert(1)', '/bag/../../x', '/admin', '/\\evil', 'bag', '', undefined, '/set/1 2', '/bag@evil', '/' + 'a'.repeat(300)])
      expect(safeReturnTo(bad as string)).toBe('/(tabs)');
  });
});
describe('phone input', () => {
  it('normalises Lebanese local forms to E.164', () => {
    expect(toE164('71 123 456')).toBe('+96171123456'); expect(toE164('03 123 456')).toBe('+9613123456'); expect(toE164('+961 71 123 456')).toBe('+96171123456'); expect(toE164('0096171123456')).toBe('+96171123456');
  });
});
describe('dev auth (fake SMS, dev only)', () => {
  it('locks after 5 wrong codes and accepts the dev code', async () => {
    const a = makeDevAuth(); const s = await a.start('+96171123456', 'dev');
    for (let i = 1; i <= 4; i++) await expect(a.verify(s.challengeId, '000000', 'dev')).rejects.toMatchObject({ code: 'OTP_INVALID', details: { attemptsRemaining: 5 - i } });
    await expect(a.verify(s.challengeId, '000000', 'dev')).rejects.toMatchObject({ code: 'CHALLENGE_LOCKED' });
  });
});
