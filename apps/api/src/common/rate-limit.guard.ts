import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { RateLimitService } from './rate-limit.service.js';
import { AppError } from './errors.js';

/** Public lookup scraping guard: 60/min per device-or-IP. */
@Injectable()
export class PublicRateLimitGuard implements CanActivate {
  constructor(@Inject(RateLimitService) private rl: RateLimitService) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const id = (req.headers['x-device-id'] as string | undefined)?.slice(0, 64) ?? req.ip ?? 'anon';
    const r = await this.rl.hit({ key: `pub:${id}`, max: 60, windowSec: 60 });
    if (!r.allowed) throw new AppError(429, 'RATE_LIMITED', 'Too many requests. Please slow down.', { retryAfterSeconds: r.retryAfterSeconds });
    return true;
  }
}
