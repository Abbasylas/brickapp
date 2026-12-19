import { Body, Controller, Get, HttpCode, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { GamesService } from './games.service.js';
import { MemberGuard, MemberId } from '../auth/member.guard.js';

@Controller('v1')
@UseGuards(MemberGuard)
export class GamesController {
  constructor(@Inject(GamesService) private svc: GamesService) {}
  @Get('me/progress') progress(@MemberId() id: string) { return this.svc.progress(id); }
  @Post('games/sessions') @HttpCode(201)
  start(@MemberId() id: string, @Body() b: unknown) {
    const { game, store } = z.object({ game: z.enum(['match', 'hunt']), store: z.string().min(1).max(40).optional() }).parse(b);
    return this.svc.start(id, game, store);
  }
  @Post('games/sessions/:id/events') @HttpCode(200)
  event(@MemberId() id: string, @Param('id') sid: string, @Body() b: unknown) {
    const { seq, move } = z.object({ seq: z.number().int().min(1), move: z.record(z.string(), z.unknown()) }).parse(b);
    return this.svc.event(id, z.string().uuid().parse(sid), seq, move);
  }
}
