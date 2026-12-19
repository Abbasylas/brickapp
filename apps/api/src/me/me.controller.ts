import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { MeService } from './me.service.js';
import { MemberGuard, MemberId } from '../auth/member.guard.js';

const setNo = z.string().regex(/^\d{3,12}$/);
const slug = z.string().min(1).max(40);

@Controller('v1/me')
@UseGuards(MemberGuard)
export class MeController {
  constructor(@Inject(MeService) private me: MeService) {}

  @Get() get(@MemberId() id: string) { return this.me.profile(id); }
  @Patch() patch(@MemberId() id: string, @Body() b: unknown) {
    return this.me.update(id, z.object({ displayName: z.string().trim().min(1).max(40).nullable().optional(), locale: z.enum(['en', 'ar']).optional(), preferredStore: slug.nullable().optional(), marketingConsent: z.boolean().optional() }).parse(b));
  }
  @Delete() @HttpCode(202) async del(@MemberId() id: string) { await this.me.deleteAccount(id); return { status: 'deleted' }; }

  @Get('wishes') wishes(@MemberId() id: string, @Query('store') store?: string) { return this.me.wishes(id, store); }
  @Post('wishes/merge') merge(@MemberId() id: string, @Body() b: unknown) { return this.me.mergeWishes(id, z.object({ sets: z.array(setNo).max(200) }).parse(b).sets); }
  @Put('wishes/:set') @HttpCode(204) async addWish(@MemberId() id: string, @Param('set') s: string) { await this.me.addWish(id, setNo.parse(s)); }
  @Delete('wishes/:set') @HttpCode(204) async rmWish(@MemberId() id: string, @Param('set') s: string) { await this.me.removeWish(id, setNo.parse(s)); }

  @Get('builds') builds(@MemberId() id: string) { return this.me.builds(id); }
  @Post('builds') addBuild(@MemberId() id: string, @Body() b: unknown) { return this.me.addBuild(id, z.object({ set: setNo, currentBag: z.number().int().optional(), totalBags: z.number().int().optional() }).parse(b)); }
  @Patch('builds/:id') updBuild(@MemberId() id: string, @Param('id') bid: string, @Body() b: unknown) {
    return this.me.updateBuild(id, z.string().uuid().parse(bid), z.object({ currentBag: z.number().int().optional(), totalBags: z.number().int().optional(), status: z.enum(['building', 'complete']).optional() }).parse(b));
  }
  @Delete('builds/:id') @HttpCode(204) async rmBuild(@MemberId() id: string, @Param('id') bid: string) { await this.me.deleteBuild(id, z.string().uuid().parse(bid)); }

  @Get('alerts') alerts(@MemberId() id: string) { return this.me.alerts(id); }
  @Put('alerts') @HttpCode(204) async setAlert(@MemberId() id: string, @Body() b: unknown) { const p = z.object({ store: slug, set: setNo }).parse(b); await this.me.setAlert(id, p.store, p.set); }
  @Delete('alerts') @HttpCode(204) async clearAlert(@MemberId() id: string, @Query() q: unknown) { const p = z.object({ store: slug, set: setNo }).parse(q); await this.me.clearAlert(id, p.store, p.set); }
  @Put('alerts/wishlist') setWl(@MemberId() id: string, @Body() b: unknown) { const p = z.object({ store: slug, on: z.boolean() }).parse(b); return this.me.setWishlistAlerts(id, p.store, p.on); }

  @Delete('push-token') @HttpCode(204) async clearPush(@MemberId() id: string) { await this.me.clearPushTokens(id); }
  @Put('push-token') @HttpCode(204) async push(@MemberId() id: string, @Body() b: unknown) { const p = z.object({ token: z.string().min(10).max(200), platform: z.enum(['ios', 'android']) }).parse(b); await this.me.setPushToken(id, p.token, p.platform); }
}
