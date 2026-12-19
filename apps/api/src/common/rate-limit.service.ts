import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../db/prisma.service.js';
import { CLOCK, type Clock } from './clock.js';

export type Limit = { key: string; max: number; windowSec: number };

/** Fixed-window counters in MySQL (no Redis needed at this scale). */
@Injectable()
export class RateLimitService {
  constructor(@Inject(PrismaService) private db: PrismaService, @Inject(CLOCK) private clock: Clock) {}

  private windowStart(windowSec: number) {
    const t = Math.floor(this.clock.now().getTime() / 1000 / windowSec) * windowSec;
    return new Date(t * 1000);
  }

  /** Increments and returns whether the request is allowed. */
  async hit(l: Limit): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
    const ws = this.windowStart(l.windowSec);
    await this.db.$executeRaw`INSERT INTO rate_limit_counters (bucketKey, windowStart, count) VALUES (${l.key}, ${ws}, 1) ON DUPLICATE KEY UPDATE count = count + 1`;
    const row = await this.db.rateLimitCounter.findUnique({ where: { bucketKey_windowStart: { bucketKey: l.key, windowStart: ws } } });
    const retry = Math.max(1, Math.ceil((ws.getTime() + l.windowSec * 1000 - this.clock.now().getTime()) / 1000));
    return { allowed: (row?.count ?? 1) <= l.max, retryAfterSeconds: retry };
  }

  /** Read-only check without incrementing. */
  async peek(l: Limit): Promise<number> {
    const row = await this.db.rateLimitCounter.findUnique({ where: { bucketKey_windowStart: { bucketKey: l.key, windowStart: this.windowStart(l.windowSec) } } });
    return row?.count ?? 0;
  }
}
