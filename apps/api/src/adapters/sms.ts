import { Injectable } from '@nestjs/common';
import { randomInt, randomUUID } from 'node:crypto';

export const SMS = Symbol('SMS');
export interface SmsVerifyAdapter {
  /** Start a provider-managed verification. Returns a provider reference (never the code). */
  start(e164: string): Promise<{ providerRef: string }>;
  check(e164: string, providerRef: string, code: string): Promise<'approved' | 'wrong' | 'expired'>;
}

/** DEV/TEST ONLY. Sends nothing. Codes live in memory; tests read them via peek(). Forbidden in production (config guard). */
@Injectable()
export class FakeSmsAdapter implements SmsVerifyAdapter {
  private codes = new Map<string, { code: string; e164: string }>();
  async start(e164: string) {
    const providerRef = `fake_${randomUUID()}`;
    this.codes.set(providerRef, { code: String(randomInt(0, 1_000_000)).padStart(6, '0'), e164 });
    return { providerRef };
  }
  async check(e164: string, providerRef: string, code: string) {
    const e = this.codes.get(providerRef);
    if (!e || e.e164 !== e164) return 'expired';
    return e.code === code ? 'approved' : 'wrong';
  }
  /** Test helper: not part of the adapter interface. */
  peek(providerRef: string) { return this.codes.get(providerRef)?.code; }
}

/** Twilio Verify candidate. Written but DISABLED until a provider is approved and carrier routes are tested.
 *  Credentials come from env only; this class sends nothing unless SMS_PROVIDER=twilio. */
@Injectable()
export class TwilioVerifyAdapter implements SmsVerifyAdapter {
  private base = 'https://verify.twilio.com/v2/Services';
  private auth() {
    const sid = process.env.TWILIO_ACCOUNT_SID, token = process.env.TWILIO_AUTH_TOKEN, svc = process.env.TWILIO_VERIFY_SERVICE_SID;
    if (!sid || !token || !svc) throw new Error('Twilio credentials not configured');
    return { header: 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'), svc };
  }
  async start(e164: string) {
    const { header, svc } = this.auth();
    const r = await fetch(`${this.base}/${svc}/Verifications`, { method: 'POST', headers: { Authorization: header, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ To: e164, Channel: 'sms' }) });
    if (!r.ok) throw new Error(`verify start failed: ${r.status}`);
    return { providerRef: ((await r.json()) as { sid: string }).sid };
  }
  async check(e164: string, _ref: string, code: string) {
    const { header, svc } = this.auth();
    const r = await fetch(`${this.base}/${svc}/VerificationCheck`, { method: 'POST', headers: { Authorization: header, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ To: e164, Code: code }) });
    if (r.status === 404) return 'expired';
    if (!r.ok) throw new Error(`verify check failed: ${r.status}`);
    return ((await r.json()) as { status: string }).status === 'approved' ? 'approved' : 'wrong';
  }
}
