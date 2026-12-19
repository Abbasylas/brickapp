// DEV ONLY: creates a dev member and one pending reservation in the LOCAL disposable DB (for the staff app demo).
if (process.env.NODE_ENV === 'production') throw new Error('dev helper');
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/db/prisma.service.js';
import { ReservationsService } from '../src/reservations/reservations.service.js';
import { seedDevStaff } from '../src/seed/demo.js';
import { uuidv7 } from '../src/common/crypto.js';
const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
const db = app.get(PrismaService); await seedDevStaff(db);
const id = uuidv7(); await db.member.create({ data: { id, phoneLookup: id.replace(/-/g, '').padEnd(64, '1'), phoneEnc: 'x', phoneLast2: '56', verifiedAt: new Date() } });
const o = await db.branchOffer.findFirstOrThrow({ where: { store: { slug: 'dbayeh' }, set: { setNumber: '42227' } } });
const r = await app.get(ReservationsService).create(id, { store: 'dbayeh', lines: [{ set: '42227', quantity: 1, offerVersion: o.sourceVersion }], requestKey: 'e2e-' + Date.now() });
// make the code retrievable for the test: accept now, print code, then re-create another pending for the UI to accept
console.log(JSON.stringify({ id: r.id, ref: r.ref }));
await app.close();
