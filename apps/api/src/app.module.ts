import { Module } from '@nestjs/common';
import { CONFIG, loadConfig } from './config.js';
import { CLOCK, systemClock } from './common/clock.js';
import { PrismaService } from './db/prisma.service.js';
import { RateLimitService } from './common/rate-limit.service.js';
import { PublicRateLimitGuard } from './common/rate-limit.guard.js';
import { CatalogService } from './catalog/catalog.service.js';
import { CatalogController } from './catalog/catalog.controller.js';
import { HealthController } from './health.controller.js';
import { SMS, FakeSmsAdapter, TwilioVerifyAdapter } from './adapters/sms.js';
import { SessionService } from './auth/session.service.js';
import { AuthService } from './auth/auth.service.js';
import { AuthController } from './auth/auth.controller.js';
import { MemberGuard } from './auth/member.guard.js';
import { MeService } from './me/me.service.js';
import { MeController } from './me/me.controller.js';
import { CONFIG as CFG, type Config } from './config.js';
import { PUSH, LogPushAdapter, ExpoPushAdapter } from './adapters/push.js';
import { InventoryService } from './catalog/inventory.service.js';
import { ReservationsService } from './reservations/reservations.service.js';
import { StaffService } from './staff/staff.service.js';
import { StaffController, StaffGuard } from './staff/staff.controller.js';
import { GamesService } from './games/games.service.js';
import { GamesController } from './games/games.controller.js';
import { NotificationsService } from './notifications/notifications.service.js';
import { ReservationsController } from './reservations/reservations.controller.js';

export const coreProviders = [
  { provide: CONFIG, useFactory: () => loadConfig() },
  { provide: CLOCK, useValue: systemClock },
  PrismaService, RateLimitService, PublicRateLimitGuard,
  FakeSmsAdapter, TwilioVerifyAdapter,
  LogPushAdapter, ExpoPushAdapter,
  { provide: PUSH, inject: [CFG, LogPushAdapter, ExpoPushAdapter], useFactory: (c: Config, l: LogPushAdapter, e: ExpoPushAdapter) => (c.PUSH_ADAPTER === 'expo' ? e : l) },
  { provide: SMS, inject: [CFG, FakeSmsAdapter, TwilioVerifyAdapter], useFactory: (c: Config, f: FakeSmsAdapter, t: TwilioVerifyAdapter) => (c.SMS_PROVIDER === 'twilio' ? t : f) },
];

@Module({
  controllers: [CatalogController, HealthController, AuthController, MeController, ReservationsController, StaffController, GamesController],
  providers: [...coreProviders, CatalogService, SessionService, AuthService, MemberGuard, MeService, InventoryService, ReservationsService, StaffService, StaffGuard, GamesService, NotificationsService],
})
export class AppModule {}
