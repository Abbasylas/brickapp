import { Controller, Get, Inject } from '@nestjs/common';
import { PrismaService } from './db/prisma.service.js';
import { AppError } from './common/errors.js';

@Controller()
export class HealthController {
  constructor(@Inject(PrismaService) private db: PrismaService) {}
  @Get('healthz') healthz() { return { ok: true }; }
  @Get('readyz') async readyz() {
    try { await this.db.$queryRaw`SELECT 1`; return { ok: true }; }
    catch { throw new AppError(503, 'PRICE_AUTHORITY_UNAVAILABLE', 'Database not ready.'); }
  }
}
