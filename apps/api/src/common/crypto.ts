import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

/** Time-ordered UUID (v7) for index-friendly primary keys. */
export function uuidv7(): string {
  const b = randomBytes(16);
  const ms = BigInt(Date.now());
  b[0] = Number((ms >> 40n) & 0xffn); b[1] = Number((ms >> 32n) & 0xffn); b[2] = Number((ms >> 24n) & 0xffn);
  b[3] = Number((ms >> 16n) & 0xffn); b[4] = Number((ms >> 8n) & 0xffn); b[5] = Number(ms & 0xffn);
  b[6] = (b[6]! & 0x0f) | 0x70; b[8] = (b[8]! & 0x3f) | 0x80;
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export const newToken = () => randomBytes(32).toString('base64url');
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const hmac = (pepper: string, s: string) => createHmac('sha256', pepper).update(s).digest('hex');
export const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export function encrypt(keyB64: string, plain: string): string {
  const key = Buffer.from(keyB64, 'base64').subarray(0, 32);
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key.length === 32 ? key : Buffer.concat([key, Buffer.alloc(32 - key.length)]), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64');
}
export function decrypt(keyB64: string, blob: string): string {
  const key = Buffer.from(keyB64, 'base64').subarray(0, 32);
  const raw = Buffer.from(blob, 'base64');
  const d = createDecipheriv('aes-256-gcm', key.length === 32 ? key : Buffer.concat([key, Buffer.alloc(32 - key.length)]), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
}

/** Pickup code alphabet excludes ambiguous characters (0/O, 1/I/L). */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function pickupCode(len = 6): string {
  const b = randomBytes(len);
  return Array.from(b, (x) => ALPHABET[x % ALPHABET.length]).join('');
}
export { randomUUID };
