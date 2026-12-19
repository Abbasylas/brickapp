import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../db/prisma.service.js';
import { CONFIG, type Config } from '../config.js';
import { CLOCK, type Clock } from '../common/clock.js';
import { AppError } from '../common/errors.js';
import { RateLimitService } from '../common/rate-limit.service.js';
import { decrypt, encrypt, hmac, uuidv7 } from '../common/crypto.js';
import { SMS, type SmsVerifyAdapter } from '../adapters/sms.js';
import { SessionService } from './session.service.js';
import { normalizePhone } from './phone.js';

const CHALLENGE_TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  constructor(
    @Inject(PrismaService) private db: PrismaService,
    @Inject(CONFIG) private cfg: Config,
    @Inject(CLOCK) private clock: Clock,
    @Inject(RateLimitService) private rl: RateLimitService,
    @Inject(SMS) private sms: SmsVerifyAdapter,
    @Inject(SessionService) private sessions: SessionService,
  ) {}

  private lookup(e164: string) { return hmac(this.cfg.PHONE_HMAC_PEPPER, e164); }

  async start(input: { phone: string; deviceId: string; ip: string; purpose: 'signin' }) {
    const p = normalizePhone(input.phone, this.cfg.ALLOWED_COUNTRIES.split(','));
    if (!p.ok) throw new AppError(400, 'PHONE_INVALID', 'Enter a valid Lebanese mobile number.');
    const lk = this.lookup(p.e164);
    const now = this.clock.now();

    // Per-phone / device / IP limits. IP is loose: carrier CGNAT shares addresses.
    for (const l of [
      { key: `otp:p:h:${lk}`, max: 5, windowSec: 3600 }, { key: `otp:p:d:${lk}`, max: 10, windowSec: 86400 },
      { key: `otp:d:h:${input.deviceId}`, max: 5, windowSec: 3600 }, { key: `otp:ip:h:${input.ip}`, max: 30, windowSec: 3600 },
    ]) {
      const r = await this.rl.hit(l);
      if (!r.allowed) throw new AppError(429, 'OTP_RATE_LIMITED', 'Please wait before requesting another code.', { retryAfterSeconds: r.retryAfterSeconds });
    }

    // Resend backoff: 30s, 60s, 120s, 240s (cap) based on recent sends to this number.
    const recent = await this.db.verificationChallenge.findMany({ where: { phoneLookup: lk, createdAt: { gt: new Date(now.getTime() - 3600_000) } }, orderBy: { createdAt: 'desc' } });
    if (recent.length > 0) {
      const gap = Math.min(30 * 2 ** (recent.length - 1), 240) * 1000;
      const wait = recent[0]!.createdAt.getTime() + gap - now.getTime();
      if (wait > 0) throw new AppError(429, 'OTP_RATE_LIMITED', 'Please wait before requesting another code.', { retryAfterSeconds: Math.ceil(wait / 1000) });
    }

    // Global spend ceiling (circuit breaker).
    const day = new Date(now.toISOString().slice(0, 10));
    await this.db.$executeRaw`INSERT INTO otp_spend_daily (day, sends) VALUES (${day}, 1) ON DUPLICATE KEY UPDATE sends = sends + 1`;
    const spend = await this.db.otpSpendDaily.findUnique({ where: { day } });
    if ((spend?.sends ?? 0) > this.cfg.OTP_DAILY_SEND_CEILING) throw new AppError(503, 'AUTH_TEMPORARILY_UNAVAILABLE', 'Sign-in is temporarily unavailable. Please try again later.');

    const { providerRef } = await this.sms.start(p.e164);
    const id = uuidv7();
    await this.db.verificationChallenge.create({
      data: { id, phoneLookup: lk, phoneEnc: encrypt(this.cfg.PHONE_ENC_KEY, p.e164), purpose: input.purpose, deviceId: input.deviceId, providerRef, createdAt: now, expiresAt: new Date(now.getTime() + CHALLENGE_TTL_MS) },
    });
    // Same response for new and returning numbers.
    return { challengeId: id, resendAfterSeconds: 30, destinationMasked: p.masked };
  }

  async verify(input: { challengeId: string; code: string; deviceId: string }) {
    const now = this.clock.now();
    const c = await this.db.verificationChallenge.findUnique({ where: { id: input.challengeId } });
    // Bound to device; a mismatch looks like any unknown challenge.
    if (!c || c.deviceId !== input.deviceId) throw new AppError(410, 'OTP_EXPIRED', 'This code has expired. Request a new one.');
    if (c.status === 'locked' || c.attempts >= MAX_ATTEMPTS) throw new AppError(423, 'CHALLENGE_LOCKED', 'Too many attempts. Request a new code.');
    if (c.status !== 'pending' || c.expiresAt <= now) throw new AppError(410, 'OTP_EXPIRED', 'This code has expired. Request a new one.');

    // Count the attempt atomically before checking, so parallel guesses cannot exceed the cap.
    const bumped = await this.db.verificationChallenge.updateMany({ where: { id: c.id, status: 'pending', attempts: { lt: MAX_ATTEMPTS } }, data: { attempts: { increment: 1 } } });
    if (bumped.count !== 1) throw new AppError(423, 'CHALLENGE_LOCKED', 'Too many attempts. Request a new code.');

    const e164 = decrypt(this.cfg.PHONE_ENC_KEY, c.phoneEnc);
    const result = await this.sms.check(e164, c.providerRef ?? '', input.code);
    if (result === 'expired') throw new AppError(410, 'OTP_EXPIRED', 'This code has expired. Request a new one.');
    if (result === 'wrong') {
      const attempts = c.attempts + 1;
      if (attempts >= MAX_ATTEMPTS) await this.db.verificationChallenge.update({ where: { id: c.id }, data: { status: 'locked' } });
      throw new AppError(400, 'OTP_INVALID', 'That code isn’t right.', { attemptsRemaining: Math.max(0, MAX_ATTEMPTS - attempts) });
    }

    // Approved: consume exactly once and upsert the unique verified member atomically.
    const member = await this.db.$transaction(async (tx) => {
      const consumed = await tx.verificationChallenge.updateMany({ where: { id: c.id, status: 'pending' }, data: { status: 'approved', consumedAt: now } });
      if (consumed.count !== 1) throw new AppError(410, 'OTP_EXPIRED', 'This code has already been used.');
      const existing = await tx.member.findUnique({ where: { phoneLookup: c.phoneLookup } });
      if (existing) return existing;
      return tx.member.create({ data: { id: uuidv7(), phoneLookup: c.phoneLookup, phoneEnc: c.phoneEnc, phoneLast2: e164.slice(-2), verifiedAt: now } });
    });
    const tokens = await this.sessions.issue(member.id, input.deviceId);
    return { ...tokens, member: await this.memberView(member.id) };
  }

  async memberView(id: string) {
    const m = await this.db.member.findUniqueOrThrow({ where: { id }, include: { xp: true } });
    const e164 = decrypt(this.cfg.PHONE_ENC_KEY, m.phoneEnc);
    const p = normalizePhone(e164, this.cfg.ALLOWED_COUNTRIES.split(','));
    const store = m.preferredStoreId ? await this.db.store.findUnique({ where: { id: m.preferredStoreId } }) : null;
    return {
      id: m.id, displayName: m.displayName, phoneMasked: p.ok ? p.masked : `•••${m.phoneLast2}`, locale: m.locale,
      preferredStore: store?.slug ?? null, marketingConsent: !!m.marketingConsentAt, xp: m.xp.reduce((a, x) => a + x.amount, 0),
    };
  }
}
