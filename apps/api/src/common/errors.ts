import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import type { ErrorCode } from '@brick/contracts';
import { ZodError } from 'zod';
import { randomUUID } from 'node:crypto';

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) { super(message); }
}

@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(e: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    const req = host.switchToHttp().getRequest();
    const requestId: string = req.headers?.['x-request-id'] ?? randomUUID();
    let status = 500, code: ErrorCode = 'INTERNAL', message = 'Something went wrong.', details: Record<string, unknown> | undefined;
    if (e instanceof AppError) { status = e.status; code = e.code; message = e.message; details = e.details; }
    else if (e instanceof ZodError) { status = 400; code = 'VALIDATION'; message = 'Invalid request.'; details = { issues: e.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) }; }
    else if (e instanceof HttpException) { status = e.getStatus(); code = status === 404 ? 'NOT_FOUND' : status === 401 ? 'UNAUTHORIZED' : status === 403 ? 'FORBIDDEN' : 'VALIDATION'; message = e.message; }
    else if (isDbDown(e)) {
      // The database (the price/stock authority) can't be reached: say so, never pretend there is no match or a zero price.
      status = 503; message = 'We can’t check right now. Please try again.';
      code = /^\/v1\/(lookup|sets|quotes|me\/wishes)/.test(req.path ?? req.url ?? '') ? 'PRICE_AUTHORITY_UNAVAILABLE' : 'INTERNAL';
      console.error(`[${requestId}] database unavailable`);
    }
    else console.error(`[${requestId}]`, e instanceof Error ? e.message : 'unknown error'); // never log bodies
    if (res.setHeader && details?.retryAfterSeconds) res.setHeader('Retry-After', String(details.retryAfterSeconds));
    res.status(status).json({ error: { code, message, ...(details ? { details } : {}), requestId } });
  }
}

const DOWN_CODES = new Set(['P1001', 'P1002', 'P1008', 'P1017', 'P2024', 'P2037']);
function isDbDown(e: unknown): boolean {
  const x = e as { name?: string; code?: string; message?: string } | null;
  if (!x) return false;
  if (x.name === 'PrismaClientInitializationError') return true;
  if (typeof x.code === 'string' && (DOWN_CODES.has(x.code) || /^(ECONNREFUSED|ECONNRESET|ETIMEDOUT|PROTOCOL_CONNECTION_LOST)$/.test(x.code))) return true;
  return /pool timeout|Can't reach database|connection (refused|lost)/i.test(x.message ?? '');
}
