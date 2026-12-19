import { CanActivate, ExecutionContext, Inject, Injectable, createParamDecorator } from '@nestjs/common';
import { SessionService } from './session.service.js';
import { PrismaService } from '../db/prisma.service.js';
import { AppError } from '../common/errors.js';

@Injectable()
export class MemberGuard implements CanActivate {
  constructor(@Inject(SessionService) private sessions: SessionService, @Inject(PrismaService) private db: PrismaService) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const h: string | undefined = req.headers.authorization;
    if (!h?.startsWith('Bearer ')) throw new AppError(401, 'UNAUTHORIZED', 'Please sign in.');
    const id = await this.sessions.verifyAccess(h.slice(7), 'member');
    const m = await this.db.member.findUnique({ where: { id }, select: { id: true, deletedAt: true } });
    if (!m || m.deletedAt) throw new AppError(401, 'UNAUTHORIZED', 'Please sign in.');
    req.memberId = id;
    return true;
  }
}
/** Authenticated member id. Every /me query must filter by this, never by a client-supplied id. */
export const MemberId = createParamDecorator((_d: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().memberId as string);
