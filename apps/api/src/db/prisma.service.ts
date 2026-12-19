import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client.js';
import { CONFIG, type Config } from '../config.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(CONFIG) config: Config) {
    const u = new URL(config.DATABASE_URL);
    super({
      adapter: new PrismaMariaDb({
        host: u.hostname, port: Number(u.port || 3306), user: decodeURIComponent(u.username),
        password: decodeURIComponent(u.password), database: u.pathname.slice(1), connectionLimit: 20,
        allowPublicKeyRetrieval: true,
      }),
    });
  }
  async onModuleDestroy() { await this.$disconnect(); }
}
