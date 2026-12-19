import { Body, CanActivate, Controller, ExecutionContext, Get, HttpCode, Inject, Injectable, Param, Post, Put, Query, Req, UseGuards, createParamDecorator } from '@nestjs/common';
import { z } from 'zod';
import { StaffService } from './staff.service.js';
import { SessionService } from '../auth/session.service.js';
import { AppError } from '../common/errors.js';

@Injectable()
export class StaffGuard implements CanActivate {
  constructor(@Inject(SessionService) private sessions: SessionService) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const h: string | undefined = req.headers.authorization;
    if (!h?.startsWith('Bearer ')) throw new AppError(401, 'UNAUTHORIZED', 'Please sign in.');
    req.staffId = await this.sessions.verifyAccess(h.slice(7), 'staff'); // a member token never passes
    return true;
  }
}
const StaffId = createParamDecorator((_d: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().staffId as string);
const uuid = z.string().uuid();

@Controller('v1/staff')
export class StaffController {
  constructor(@Inject(StaffService) private svc: StaffService) {}

  @Post('auth/login') @HttpCode(200)
  login(@Body() b: unknown, @Req() req: { ip?: string }) {
    const { email, password, totp } = z.object({ email: z.string().email().max(160), password: z.string().min(1).max(200), totp: z.string().regex(/^\d{6}$/).optional() }).parse(b);
    return this.svc.login(email, password, totp, req.ip ?? 'unknown');
  }

  @Get('stores') @UseGuards(StaffGuard) stores(@StaffId() id: string) { return this.svc.stores(id); }
  @Get('stores/:slug/reservations') @UseGuards(StaffGuard)
  list(@StaffId() id: string, @Param('slug') slug: string, @Query('status') status?: string) {
    return this.svc.list(id, slug, status ? z.enum(['pending', 'ready', 'declined', 'cancelled', 'collected', 'expired']).parse(status) : undefined);
  }
  @Post('reservations/:id/accept') @HttpCode(204) @UseGuards(StaffGuard) async accept(@StaffId() s: string, @Param('id') id: string) { await this.svc.accept(s, uuid.parse(id)); }
  @Post('reservations/:id/decline') @HttpCode(204) @UseGuards(StaffGuard) async decline(@StaffId() s: string, @Param('id') id: string) { await this.svc.decline(s, uuid.parse(id)); }
  @Post('reservations/:id/collect') @HttpCode(204) @UseGuards(StaffGuard)
  async collect(@StaffId() s: string, @Param('id') id: string, @Body() b: unknown) { await this.svc.collect(s, uuid.parse(id), z.object({ code: z.string().min(4).max(12) }).parse(b).code); }

  @Put('stores/:slug/stock/:set') @HttpCode(204) @UseGuards(StaffGuard)
  async stock(@StaffId() s: string, @Param('slug') slug: string, @Param('set') set: string, @Body() b: unknown) {
    await this.svc.setStock(s, slug, z.string().regex(/^\d{3,12}$/).parse(set), z.object({ onHand: z.number().int().min(0).max(100000) }).parse(b).onHand);
  }
  @Put('stores/:slug/price/:set') @HttpCode(204) @UseGuards(StaffGuard)
  async price(@StaffId() s: string, @Param('slug') slug: string, @Param('set') set: string, @Body() b: unknown) {
    const { priceMinor, currency } = z.object({ priceMinor: z.number().int().min(1), currency: z.string().length(3).default('USD') }).parse(b);
    await this.svc.setPrice(s, slug, z.string().regex(/^\d{3,12}$/).parse(set), priceMinor, currency);
  }
}
