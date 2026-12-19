import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../src/app.module.js';
import { ErrorFilter } from '../src/common/errors.js';
import { CLOCK, type Clock } from '../src/common/clock.js';
import { PrismaService } from '../src/db/prisma.service.js';
import { FakeSmsAdapter } from '../src/adapters/sms.js';
import { seedDemo, seedDevStaff } from '../src/seed/demo.js';

export class TestClock implements Clock {
  constructor(public t = new Date('2026-12-19T09:00:00Z')) {}
  now() { return new Date(this.t); }
  advance(ms: number) { this.t = new Date(this.t.getTime() + ms); }
}

export type Ctx = Awaited<ReturnType<typeof boot>>;

export async function boot() {
  const clock = new TestClock();
  const mod = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(CLOCK).useValue(clock).compile();
  const app = mod.createNestApplication<NestExpressApplication>({ logger: false });
  app.set('trust proxy', 1);
  app.useGlobalFilters(new ErrorFilter());
  await app.listen(0);
  const db = app.get(PrismaService);
  const sms = app.get(FakeSmsAdapter);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;

  async function call(method: string, path: string, opts: { body?: unknown; token?: string; headers?: Record<string, string> } = {}) {
    const res = await fetch(base + path, {
      method, headers: { 'content-type': 'application/json', ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}), ...opts.headers },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
  }

  async function reset() {
    const tables = await db.$queryRaw<{ t: string }[]>`SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name <> '_prisma_migrations'`;
    await db.$transaction(async (tx) => { // one connection: FOREIGN_KEY_CHECKS is per-connection
      await tx.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0');
      for (const { t } of tables) await tx.$executeRawUnsafe(`TRUNCATE TABLE \`${t}\``);
      await tx.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1');
    }, { timeout: 30_000 });
    clock.t = new Date('2026-12-19T09:00:00Z');
    await seedDemo(db, clock.now());
    await seedDevStaff(db);
  }

  /** Full verified login using the fake provider. Each call uses a unique device so rate limits don't collide. */
  let n = 0;
  async function login(phone = '71123456', device = `dev-${++n}-${Math.random().toString(36).slice(2, 10)}`) {
    const s = await call('POST', '/v1/auth/start', { body: { phone, deviceId: device } });
    if (s.status !== 202) throw new Error('start failed ' + JSON.stringify(s.body));
    const ch = await db.verificationChallenge.findUniqueOrThrow({ where: { id: s.body.challengeId } });
    const code = sms.peek(ch.providerRef!)!;
    const v = await call('POST', '/v1/auth/verify', { body: { challengeId: s.body.challengeId, code, deviceId: device } });
    if (v.status !== 200) throw new Error('verify failed ' + JSON.stringify(v.body));
    return { ...v.body, deviceId: device } as { accessToken: string; refreshToken: string; member: { id: string }; deviceId: string };
  }

  return { app, db, sms, clock, call, reset, login, close: () => app.close() };
}
