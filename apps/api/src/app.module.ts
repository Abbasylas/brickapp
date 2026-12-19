import { Module } from '@nestjs/common';
import { CONFIG, loadConfig } from './config.js';
import { CLOCK, systemClock } from './common/clock.js';
import { PrismaService } from './db/prisma.service.js';
import { RateLimitService } from './common/rate-limit.service.js';
import { PublicRateLimitGuard } from './common/rate-limit.guard.js';
import { CatalogService } from './catalog/catalog.service.js';
import { CatalogController } from './catalog/catalog.controller.js';
import { HealthController } from './health.controller.js';

export const coreProviders = [
  { provide: CONFIG, useFactory: () => loadConfig() },
  { provide: CLOCK, useValue: systemClock },
  PrismaService, RateLimitService, PublicRateLimitGuard,
];

@Module({
  controllers: [CatalogController, HealthController],
  providers: [...coreProviders, CatalogService],
})
export class AppModule {}
