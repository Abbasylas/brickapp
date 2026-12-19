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
    else console.error(`[${requestId}]`, e instanceof Error ? e.message : 'unknown error'); // never log bodies
    if (res.setHeader && details?.retryAfterSeconds) res.setHeader('Retry-After', String(details.retryAfterSeconds));
    res.status(status).json({ error: { code, message, ...(details ? { details } : {}), requestId } });
  }
}
