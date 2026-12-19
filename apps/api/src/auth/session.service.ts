import { Inject, Injectable } from '@nestjs/common';
import { SignJWT, jwtVerify, generateKeyPair, importPKCS8, importSPKI, type CryptoKey } from 'jose';
import { PrismaService } from '../db/prisma.service.js';
import { CONFIG, type Config } from '../config.js';
import { CLOCK, type Clock } from '../common/clock.js';
import { AppError } from '../common/errors.js';
import { newToken, sha256, uuidv7 } from '../common/crypto.js';

const ACCESS_TTL_S = 600;           // 10 minutes
const REFRESH_TTL_MS = 60 * 864e5;  // 60 days

@Injectable()
export class SessionService {
  private keys?: Promise<{ priv: CryptoKey; pub: CryptoKey }>;
  constructor(@Inject(PrismaService) private db: PrismaService, @Inject(CONFIG) private cfg: Config, @Inject(CLOCK) private clock: Clock) {}

  private getKeys() {
    this.keys ??= (async () => {
      if (this.cfg.JWT_PRIVATE_KEY_PEM && this.cfg.JWT_PUBLIC_KEY_PEM)
        return { priv: (await importPKCS8(this.cfg.JWT_PRIVATE_KEY_PEM, 'ES256')) as CryptoKey, pub: (await importSPKI(this.cfg.JWT_PUBLIC_KEY_PEM, 'ES256')) as CryptoKey };
      const kp = await generateKeyPair('ES256'); // ephemeral: dev/test only (production requires configured keys)
      return { priv: kp.privateKey as CryptoKey, pub: kp.publicKey as CryptoKey };
    })();
    return this.keys;
  }

  async signAccess(memberId: string, kind: 'member' | 'staff' = 'member', ttlS = ACCESS_TTL_S) {
    const { priv } = await this.getKeys();
    const now = Math.floor(this.clock.now().getTime() / 1000);
    return new SignJWT({ typ: kind }).setProtectedHeader({ alg: 'ES256' }).setSubject(memberId).setIssuedAt(now).setExpirationTime(now + ttlS).sign(priv);
  }

  async verifyAccess(token: string, kind: 'member' | 'staff' = 'member'): Promise<string> {
    const { pub } = await this.getKeys();
    try {
      const { payload } = await jwtVerify(token, pub, { algorithms: ['ES256'], currentDate: this.clock.now() });
      if (payload.typ !== kind || !payload.sub) throw new Error('wrong token type');
      return payload.sub;
    } catch { throw new AppError(401, 'UNAUTHORIZED', 'Please sign in again.'); }
  }

  /** New session family (login). */
  async issue(memberId: string, deviceId: string, familyId = uuidv7()) {
    const refresh = newToken();
    await this.db.session.create({ data: { id: uuidv7(), memberId, familyId, refreshDigest: sha256(refresh), deviceId, expiresAt: new Date(this.clock.now().getTime() + REFRESH_TTL_MS) } });
    return { accessToken: await this.signAccess(memberId), refreshToken: refresh, expiresInSeconds: ACCESS_TTL_S };
  }

  /** Rotate. Reusing an already-rotated token revokes the whole family. */
  async refresh(refreshToken: string) {
    const s = await this.db.session.findUnique({ where: { refreshDigest: sha256(refreshToken) } });
    const revoked = () => new AppError(401, 'SESSION_REVOKED', 'Please sign in again.');
    if (!s) throw revoked();
    if (s.revokedAt || s.replacedBy) { await this.revokeFamily(s.familyId); throw revoked(); }
    if (s.expiresAt <= this.clock.now()) throw revoked();
    const newRefresh = newToken();
    const newId = uuidv7();
    // Atomic: only one concurrent rotation wins.
    const won = await this.db.session.updateMany({ where: { id: s.id, revokedAt: null, replacedBy: null }, data: { revokedAt: this.clock.now(), replacedBy: newId } });
    if (won.count !== 1) { await this.revokeFamily(s.familyId); throw revoked(); }
    await this.db.session.create({ data: { id: newId, memberId: s.memberId, familyId: s.familyId, refreshDigest: sha256(newRefresh), deviceId: s.deviceId, expiresAt: new Date(this.clock.now().getTime() + REFRESH_TTL_MS) } });
    return { accessToken: await this.signAccess(s.memberId), refreshToken: newRefresh, expiresInSeconds: ACCESS_TTL_S };
  }

  async logout(refreshToken: string) {
    const s = await this.db.session.findUnique({ where: { refreshDigest: sha256(refreshToken) } });
    if (s) await this.revokeFamily(s.familyId);
  }
  revokeFamily(familyId: string) { return this.db.session.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: this.clock.now() } }); }
  revokeAll(memberId: string) { return this.db.session.updateMany({ where: { memberId, revokedAt: null }, data: { revokedAt: this.clock.now() } }); }
}
