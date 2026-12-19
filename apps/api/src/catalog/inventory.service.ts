import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../db/prisma.service.js';
import { CLOCK, type Clock } from '../common/clock.js';
import { uuidv7 } from '../common/crypto.js';

/** Single entry point for authoritative stock/price writes (staff, import). Emits restock events on genuine transitions. */
@Injectable()
export class InventoryService {
  constructor(@Inject(PrismaService) private db: PrismaService, @Inject(CLOCK) private clock: Clock) {}

  /** Sets on-hand. A RestockEvent is created only on unavailable -> available (available = onHand - reserved). */
  async setOnHand(storeId: string, setId: string, onHand: number) {
    const now = this.clock.now();
    return this.db.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ onHand: number; reserved: number }[]>`SELECT onHand, reserved FROM inventory WHERE storeId = ${storeId} AND setId = ${setId} FOR UPDATE`;
      const before = rows[0];
      const wasAvailable = before ? before.onHand - before.reserved > 0 : false;
      if (before) await tx.inventory.update({ where: { storeId_setId: { storeId, setId } }, data: { onHand, observedAt: now, sourceVersion: { increment: 1 } } });
      else await tx.inventory.create({ data: { storeId, setId, onHand, reserved: 0, observedAt: now } });
      const nowAvailable = onHand - (before?.reserved ?? 0) > 0;
      let restock = false;
      if (!wasAvailable && nowAvailable) { await tx.restockEvent.create({ data: { id: uuidv7(), storeId, setId, createdAt: now } }); restock = true; }
      return { restock };
    });
  }

  async setPrice(storeId: string, setId: string, priceMinor: number, currency: string) {
    const now = this.clock.now();
    await this.db.$transaction(async (tx) => {
      const cur = await tx.branchOffer.findUnique({ where: { storeId_setId: { storeId, setId } } });
      if (cur) await tx.branchOffer.update({ where: { storeId_setId: { storeId, setId } }, data: { priceMinor: BigInt(priceMinor), currency, observedAt: now, sourceVersion: { increment: 1 } } });
      else await tx.branchOffer.create({ data: { storeId, setId, priceMinor: BigInt(priceMinor), currency, observedAt: now } });
    });
  }
}
