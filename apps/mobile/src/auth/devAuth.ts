import { AuthError, type AuthClient, type Member } from './types';

/**
 * DEV ONLY fake SMS + member, used when the app runs on fixtures. The code is always 123456.
 * Selected only when __DEV__ and no API URL; src/auth/index.ts throws in any other configuration.
 */
export function makeDevAuth(): AuthClient {
  let member: Member | null = null; let tries = 0; const challenges = new Map<string, string>();
  const mask = (p: string) => `${p.slice(0, 4)} ${p.slice(4, 6)} ••• •${p.slice(-2)}`;
  return {
    async start(phone) {
      if (!/^\+961\d{7,8}$/.test(phone)) throw new AuthError('PHONE_INVALID');
      const id = '00000000-0000-4000-8000-' + String(Date.now()).padStart(12, '0'); challenges.set(id, phone); tries = 0;
      return { challengeId: id, resendAfterSeconds: 30, destinationMasked: mask(phone) };
    },
    async verify(id, code) {
      if (!challenges.has(id)) throw new AuthError('OTP_EXPIRED');
      if (code !== '123456') { tries++; if (tries >= 5) throw new AuthError('CHALLENGE_LOCKED'); throw new AuthError('OTP_INVALID', { attemptsRemaining: 5 - tries }); }
      member = { id: 'dev-member', displayName: null, phoneMasked: mask(challenges.get(id)!), locale: 'en' };
      return { accessToken: 'dev-access', refreshToken: 'dev-refresh-token-0000000000', member };
    },
    async refresh() { if (!member) throw new AuthError('SESSION_REVOKED'); return { accessToken: 'dev-access', refreshToken: 'dev-refresh-token-0000000000' }; },
    async logout() { member = null; },
    async me() { if (!member) throw new AuthError('UNAUTHORIZED'); return member; },
    async updateMe(_t, p) { if (!member) throw new AuthError('UNAUTHORIZED'); member = { ...member, ...(p.displayName !== undefined ? { displayName: p.displayName } : {}), ...(p.marketingConsent !== undefined ? { marketingConsent: p.marketingConsent } : {}) }; return member; },
    async deleteAccount() { member = null; },
    async mergeWishes() {},
  };
}
