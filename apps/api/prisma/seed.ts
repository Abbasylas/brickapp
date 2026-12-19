import { loadConfig } from '../src/config.js';
import { PrismaService } from '../src/db/prisma.service.js';
import { seedDemo, seedDevStaff } from '../src/seed/demo.js';

const cfg = loadConfig();
if (cfg.NODE_ENV === 'production') throw new Error('Refusing to seed demo data in production.');
const db = new PrismaService(cfg);
await seedDemo(db);
await seedDevStaff(db);
console.log('seeded demo data');
await db.$disconnect();
