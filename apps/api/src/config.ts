import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().default('mysql://brick:brick@localhost:3306/brickstore'),
  PRICE_ADAPTER: z.enum(['fixture', 'db', 'pos']).default('db'),
  SMS_PROVIDER: z.enum(['fake', 'twilio']).default('fake'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'), // comma-separated browser origins (staff web app). Mobile apps don't use CORS.
  PUSH_ADAPTER: z.enum(['log', 'expo']).default('log'),
  ALLOWED_COUNTRIES: z.string().default('LB'),
  PHONE_HMAC_PEPPER: z.string().default('dev-pepper-dev-pepper-dev-pepper-00'),
  PHONE_ENC_KEY: z.string().default('ZGV2LWVuYy1rZXktZGV2LWVuYy1rZXktMDAwMDA='), // 32 bytes b64 (dev)
  JWT_PRIVATE_KEY_PEM: z.string().optional(),
  JWT_PUBLIC_KEY_PEM: z.string().optional(),
  OTP_DAILY_SEND_CEILING: z.coerce.number().default(500),
  PRICE_FRESHNESS_LIMIT_MIN: z.coerce.number().default(60 * 24),
  LOW_STOCK_THRESHOLD: z.coerce.number().default(2),
  PENDING_TIMEOUT_MIN: z.coerce.number().default(120),
  READY_HOLD_HOURS: z.coerce.number().default(24),
  MAX_OPEN_RESERVATIONS: z.coerce.number().default(2),
});
export type Config = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const c = schema.parse(env);
  if (c.NODE_ENV === 'production') {
    // Dev shortcuts must never reach production.
    if (c.SMS_PROVIDER === 'fake') throw new Error('SMS_PROVIDER=fake is forbidden in production');
    if (c.PRICE_ADAPTER === 'fixture') throw new Error('PRICE_ADAPTER=fixture is forbidden in production');
    if (!c.JWT_PRIVATE_KEY_PEM || !c.JWT_PUBLIC_KEY_PEM) throw new Error('JWT keys required in production');
    if (env.PHONE_HMAC_PEPPER === undefined || env.PHONE_ENC_KEY === undefined)
      throw new Error('PHONE_HMAC_PEPPER and PHONE_ENC_KEY required in production');
  }
  return c;
}
export const CONFIG = Symbol('CONFIG');
