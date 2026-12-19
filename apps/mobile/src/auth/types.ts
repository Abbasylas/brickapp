export type Member = { id: string; displayName: string | null; phoneMasked: string; locale: 'en' | 'ar'; marketingConsent?: boolean };
export type AuthErrorCode = 'PHONE_INVALID' | 'OTP_RATE_LIMITED' | 'OTP_INVALID' | 'OTP_EXPIRED' | 'CHALLENGE_LOCKED' | 'AUTH_TEMPORARILY_UNAVAILABLE' | 'UNAUTHORIZED' | 'SESSION_REVOKED' | 'OFFLINE' | 'UNEXPECTED';
export class AuthError extends Error {
  constructor(public code: AuthErrorCode, public details: Record<string, unknown> = {}) { super(code); }
  get retryAfterSeconds() { return typeof this.details.retryAfterSeconds === 'number' ? this.details.retryAfterSeconds : undefined; }
  get attemptsRemaining() { return typeof this.details.attemptsRemaining === 'number' ? this.details.attemptsRemaining : undefined; }
}
export type Tokens = { accessToken: string; refreshToken: string };
export type StartResult = { challengeId: string; resendAfterSeconds: number; destinationMasked: string };
export interface AuthClient {
  start(phone: string, deviceId: string): Promise<StartResult>;
  verify(challengeId: string, code: string, deviceId: string): Promise<Tokens & { member: Member }>;
  refresh(refreshToken: string): Promise<Tokens>;
  logout(accessToken: string, refreshToken: string): Promise<void>;
  me(accessToken: string): Promise<Member>;
  updateMe(accessToken: string, p: { displayName?: string | null; marketingConsent?: boolean; locale?: 'en' | 'ar' }): Promise<Member>;
  deleteAccount(accessToken: string): Promise<void>;
  mergeWishes(accessToken: string, sets: string[]): Promise<void>;
}
