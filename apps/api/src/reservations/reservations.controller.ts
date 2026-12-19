import { Body, Controller, Get, Headers, HttpCode, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { ReservationsService } from './reservations.service.js';
import { MemberGuard, MemberId } from '../auth/member.guard.js';
import { AppError } from '../common/errors.js';

const body = z.object({
  store: z.string().min(1).max(40),
  lines: z.array(z.object({ set: z.string().regex(/^\d{3,12}$/), quantity: z.number().int().min(1).max(3), offerVersion: z.number().int().min(1) })).min(1).max(20),
});

@Controller('v1/reservations')
@UseGuards(MemberGuard)
export class ReservationsController {
  constructor(@Inject(ReservationsService) private svc: ReservationsService) {}

  @Post() @HttpCode(201)
  async create(@MemberId() id: string, @Headers('idempotency-key') key: string | undefined, @Body() b: unknown) {
    if (!key || !/^[A-Za-z0-9_-]{8,64}$/.test(key)) throw new AppError(400, 'VALIDATION', 'Idempotency-Key header is required (8-64 chars).');
    return this.svc.create(id, { ...body.parse(b), requestKey: key });
  }
  @Get() list(@MemberId() id: string) { return this.svc.list(id); }
  @Get(':id') get(@MemberId() mid: string, @Param('id') id: string) { return this.svc.view(z.string().uuid().parse(id), mid); }
  @Post(':id/cancel') @HttpCode(200) cancel(@MemberId() mid: string, @Param('id') id: string) { return this.svc.cancel(mid, z.string().uuid().parse(id)); }
}
