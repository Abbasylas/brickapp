import { Body, Controller, HttpCode, Inject, Post, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AuthService } from './auth.service.js';
import { SessionService } from './session.service.js';
import { MemberGuard } from './member.guard.js';

const start = z.object({ phone: z.string().min(5).max(24), deviceId: z.string().min(8).max(64), purpose: z.literal('signin').default('signin') });
const verify = z.object({ challengeId: z.string().uuid(), code: z.string().regex(/^\d{6}$/), deviceId: z.string().min(8).max(64) });
const refresh = z.object({ refreshToken: z.string().min(20).max(200) });

@Controller('v1/auth')
export class AuthController {
  constructor(@Inject(AuthService) private auth: AuthService, @Inject(SessionService) private sessions: SessionService) {}

  @Post('start') @HttpCode(202)
  start(@Body() b: unknown, @Req() req: { ip?: string }) { const p = start.parse(b); return this.auth.start({ ...p, ip: req.ip ?? 'unknown' }); }

  @Post('verify') @HttpCode(200)
  verify(@Body() b: unknown) { return this.auth.verify(verify.parse(b)); }

  @Post('refresh') @HttpCode(200)
  refresh(@Body() b: unknown) { return this.sessions.refresh(refresh.parse(b).refreshToken); }

  @Post('logout') @HttpCode(204) @UseGuards(MemberGuard)
  async logout(@Body() b: unknown) { await this.sessions.logout(refresh.parse(b).refreshToken); }
}
