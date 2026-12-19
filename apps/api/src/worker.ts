import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ReservationsService } from './reservations/reservations.service.js';
import { NotificationsService } from './notifications/notifications.service.js';

/** Tick-based worker. Every scan is idempotent (conditional updates + unique rows), so several instances are safe. */
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
const res = app.get(ReservationsService), notes = app.get(NotificationsService);
const every = Number(process.env.WORKER_TICK_MS ?? 30_000);
let running = false;
async function tick() {
  if (running) return; running = true;
  try {
    const e = await res.expireDue(), n = await notes.dispatchRestocks();
    if (e.expired || n.sent) console.log(`worker: expired=${e.expired} restock_sent=${n.sent}`); // counts only, never identities
  } catch (err) { console.error('worker tick failed:', (err as Error).message); } finally { running = false; }
}
const timer = setInterval(tick, every); await tick();
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, async () => { clearInterval(timer); await app.close(); process.exit(0); });
