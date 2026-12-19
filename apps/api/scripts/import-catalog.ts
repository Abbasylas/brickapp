import { readFileSync } from 'node:fs';
import { PrismaService } from '../src/db/prisma.service.js';
import { loadConfig } from '../src/config.js';
import { importCatalogCsv } from '../src/catalog/import.js';

// usage: tsx scripts/import-catalog.ts file.csv [--apply]   (dry run unless --apply)
const [file, flag] = process.argv.slice(2);
if (!file) { console.error('usage: import-catalog <file.csv> [--apply]'); process.exit(2); }
const db = new PrismaService(loadConfig());
const rep = await importCatalogCsv(db, readFileSync(file, 'utf8'), { dryRun: flag !== '--apply' });
console.log(JSON.stringify(rep, null, 2));
await db.$disconnect();
process.exit(rep.rejected.length ? 1 : 0);
