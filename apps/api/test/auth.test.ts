import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { boot, type Ctx } from './helpers';

let c: Ctx;
beforeAll(async () => { c = await boot(); });
afterAll(async () => { await c.close(); });
beforeEach(async () => { await c.reset(); });

const start = (phone: string, deviceId: string) => c.call('POST', '/v1/auth/start', { body: { phone, deviceId } });

describe('verified login', () => {
  it('start returns a neutral masked response; login creates a verified member', async () => {
    const s = await start('71123456', 'device-aaaa1111');
    expect(s.status).toBe(202);
    expect(s.body).toMatchObject({ resendAfterSeconds: 30, destinationMasked: '+961 71 ••• •56' });
    c.clock.advance(60_000); // respect resend backoff
    const u = await c.login('71123456');
    expect(u.member.id).toBeTruthy();
    const me = await c.call('GET', '/v1/me', { token: u.accessToken });
    expect(me.body.phoneMasked).toBe('+961 71 ••• •56');
  });
  it('same response shape for new and returning numbers; one member per number', async () => {
    await c.login('71123456');
    c.clock.advance(5 * 60_000);
    const again = await start('71123456', 'device-bbbb2222');
    expect(Object.keys(again.body).sort()).toEqual(['challengeId', 'destinationMasked', 'resendAfterSeconds']);
    c.clock.advance(5 * 60_000);
    await c.login('71123456');
    expect(await c.db.member.count()).toBe(1);
  });
  it('rejects non-mobile, foreign and malformed numbers', async () => {
    expect((await start('01123456', 'device-cccc3333')).body.error.code).toBe('PHONE_INVALID'); // landline
    expect((await start('+14155552671', 'device-cccc3333')).body.error.code).toBe('PHONE_INVALID'); // not allowed country
    expect((await start('abc', 'device-cccc3333')).status).toBe(400);
  });
  it('wrong code reports attempts remaining; locks after 5; correct code then refused', async () => {
    const s = await start('71123456', 'device-dddd4444');
    const ch = await c.db.verificationChallenge.findUniqueOrThrow({ where: { id: s.body.challengeId } });
    const good = c.sms.peek(ch.providerRef!)!;
    const bad = good === '000000' ? '111111' : '000000';
    const r1 = await c.call('POST', '/v1/auth/verify', { body: { challengeId: s.body.challengeId, code: bad, deviceId: 'device-dddd4444' } });
    expect(r1.status).toBe(400);
    expect(r1.body.error).toMatchObject({ code: 'OTP_INVALID', details: { attemptsRemaining: 4 } });
    for (let i = 0; i < 4; i++) await c.call('POST', '/v1/auth/verify', { body: { challengeId: s.body.challengeId, code: bad, deviceId: 'device-dddd4444' } });
    const locked = await c.call('POST', '/v1/auth/verify', { body: { challengeId: s.body.challengeId, code: good, deviceId: 'device-dddd4444' } });
    expect(locked.status).toBe(423);
    expect(locked.body.error.code).toBe('CHALLENGE_LOCKED');
  });
  it('expired code is 410; replay of a consumed challenge is refused', async () => {
    const s = await start('71123456', 'device-eeee5555');
    const ch = await c.db.verificationChallenge.findUniqueOrThrow({ where: { id: s.body.challengeId } });
    const code = c.sms.peek(ch.providerRef!)!;
    const ok = await c.call('POST', '/v1/auth/verify', { body: { challengeId: s.body.challengeId, code, deviceId: 'device-eeee5555' } });
    expect(ok.status).toBe(200);
    const replay = await c.call('POST', '/v1/auth/verify', { body: { challengeId: s.body.challengeId, code, deviceId: 'device-eeee5555' } });
    expect(replay.status).toBe(410);
    const s2 = await start('71999888', 'device-ffff6666');
    c.clock.advance(11 * 60_000);
    const ch2 = await c.db.verificationChallenge.findUniqueOrThrow({ where: { id: s2.body.challengeId } });
    const late = await c.call('POST', '/v1/auth/verify', { body: { challengeId: s2.body.challengeId, code: c.sms.peek(ch2.providerRef!)!, deviceId: 'device-ffff6666' } });
    expect(late.status).toBe(410);
    expect(late.body.error.code).toBe('OTP_EXPIRED');
  });
  it('challenge is bound to the requesting device', async () => {
    const s = await start('71123456', 'device-gggg7777');
    const ch = await c.db.verificationChallenge.findUniqueOrThrow({ where: { id: s.body.challengeId } });
    const r = await c.call('POST', '/v1/auth/verify', { body: { challengeId: s.body.challengeId, code: c.sms.peek(ch.providerRef!)!, deviceId: 'other-device-0000' } });
    expect(r.status).toBe(410);
  });
});

describe('OTP abuse controls', () => {
  it('enforces resend backoff 30s then 60s', async () => {
    expect((await start('71123456', 'device-hhhh8888')).status).toBe(202);
    const early = await start('71123456', 'device-hhhh8888');
    expect(early.status).toBe(429);
    expect(early.body.error.code).toBe('OTP_RATE_LIMITED');
    expect(early.body.error.details.retryAfterSeconds).toBeGreaterThan(0);
    c.clock.advance(31_000);
    expect((await start('71123456', 'device-hhhh8888')).status).toBe(202);
    c.clock.advance(31_000); // second gap requires 60s
    expect((await start('71123456', 'device-hhhh8888')).status).toBe(429);
  });
  it('caps sends per device per hour', async () => {
    let last = 0;
    for (let i = 0; i < 7; i++) { c.clock.advance(5 * 60_000); last = (await start(`7112${3400 + i}`, 'device-iiii9999')).status; }
    expect(last).toBe(429);
  });
  it('global spend ceiling trips a circuit breaker (503)', async () => {
    const day = new Date(c.clock.now().toISOString().slice(0, 10));
    await c.db.otpSpendDaily.create({ data: { day, sends: 500 } });
    const r = await start('71123456', 'device-jjjj0000');
    expect(r.status).toBe(503);
    expect(r.body.error.code).toBe('AUTH_TEMPORARILY_UNAVAILABLE');
  });
  it('never stores raw codes or plaintext phone numbers', async () => {
    await c.login('71123456');
    const ch = await c.db.verificationChallenge.findFirstOrThrow();
    const m = await c.db.member.findFirstOrThrow();
    expect(JSON.stringify([ch, m])).not.toContain('71123456');
    expect(JSON.stringify([ch, m])).not.toContain('+96171123456');
    expect(m.phoneLookup).toHaveLength(64);
  });
});

describe('sessions', () => {
  it('refresh rotates; reusing an old refresh token revokes the whole family', async () => {
    const u = await c.login('71123456');
    const r1 = await c.call('POST', '/v1/auth/refresh', { body: { refreshToken: u.refreshToken } });
    expect(r1.status).toBe(200);
    expect(r1.body.refreshToken).not.toBe(u.refreshToken);
    const reuse = await c.call('POST', '/v1/auth/refresh', { body: { refreshToken: u.refreshToken } });
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe('SESSION_REVOKED');
    const after = await c.call('POST', '/v1/auth/refresh', { body: { refreshToken: r1.body.refreshToken } });
    expect(after.status).toBe(401); // family revoked
  });
  it('concurrent refreshes: exactly one wins', async () => {
    const u = await c.login('71123456');
    const rs = await Promise.all(Array.from({ length: 6 }, () => c.call('POST', '/v1/auth/refresh', { body: { refreshToken: u.refreshToken } })));
    expect(rs.filter((r) => r.status === 200)).toHaveLength(1);
  });
  it('logout revokes the session; expired access token is rejected', async () => {
    const u = await c.login('71123456');
    expect((await c.call('POST', '/v1/auth/logout', { token: u.accessToken, body: { refreshToken: u.refreshToken } })).status).toBe(204);
    expect((await c.call('POST', '/v1/auth/refresh', { body: { refreshToken: u.refreshToken } })).status).toBe(401);
    c.clock.advance(5 * 60_000);
    const v = await c.login('71123456');
    c.clock.advance(11 * 60_000);
    expect((await c.call('GET', '/v1/me', { token: v.accessToken })).status).toBe(401);
  });
  it('protected routes need a token', async () => {
    expect((await c.call('GET', '/v1/me')).status).toBe(401);
    expect((await c.call('GET', '/v1/me', { token: 'garbage' })).status).toBe(401);
  });
});
