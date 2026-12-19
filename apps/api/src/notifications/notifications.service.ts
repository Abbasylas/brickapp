import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../db/prisma.service.js';
import { CLOCK, type Clock } from '../common/clock.js';
import { uuidv7 } from '../common/crypto.js';
import { PUSH, type PushAdapter } from '../adapters/push.js';

const WINDOW_MS = 6 * 3600_000;

@Injectable()
export class NotificationsService {
  constructor(@Inject(PrismaService) private db: PrismaService, @Inject(CLOCK) private clock: Clock, @Inject(PUSH) private push: PushAdapter) {}

  /**
   * One notification per (alert, restock event): the unique index makes a re-run a no-op, and unsent rows are retried.
   * A restock event only exists for an unavailable→available transition (see InventoryService).
   */
  async dispatchRestocks() {
    const now = this.clock.now();
    const events = await this.db.restockEvent.findMany({ where: { createdAt: { gte: new Date(now.getTime() - WINDOW_MS) } }, orderBy: { createdAt: 'asc' } });
    let queued = 0, sent = 0;
    for (const ev of events) {
      const alerts = await this.db.alert.findMany({
        where: { storeId: ev.storeId, setId: ev.setId, armed: true, unsubscribedAt: null, member: { deletedAt: null }, OR: [{ lastNotifiedAt: null }, { lastNotifiedAt: { lt: ev.createdAt } }] },
        select: { id: true },
      });
      if (alerts.length) {
        const r = await this.db.notification.createMany({ data: alerts.map((a) => ({ id: uuidv7(), alertId: a.id, restockEventId: ev.id })), skipDuplicates: true });
        queued += r.count;
      }
    }
    const pending = await this.db.notification.findMany({
      where: { sentAt: null, restockEventId: { in: events.map((e) => e.id) } },
      include: { alert: { include: { set: { include: { texts: true } }, member: { include: { pushTokens: true } } } }, restockEvent: { include: { } } },
    });
    for (const n of pending) {
      // Claim the row first so two workers can't both send it.
      const claimed = await this.db.notification.updateMany({ where: { id: n.id, sentAt: null }, data: { sentAt: now } });
      if (claimed.count !== 1) continue;
      const store = await this.db.store.findUnique({ where: { id: n.alert.storeId } });
      const tokens = n.alert.member.pushTokens.map((t) => t.token);
      try {
        await this.push.send(tokens, {
          title: 'Back in stock', body: `${n.alert.set.texts.find((t) => t.locale === 'en')?.name ?? 'A set you saved'} is available at ${store?.name ?? 'your store'}.`,
          data: { type: 'restock', store: store?.slug ?? '', set: n.alert.set.setNumber, alertId: n.alertId },
        });
        await this.db.alert.update({ where: { id: n.alertId }, data: { lastNotifiedAt: now } });
        sent++;
      } catch { await this.db.notification.update({ where: { id: n.id }, data: { sentAt: null } }); } // retry next tick
    }
    return { queued, sent };
  }
}
