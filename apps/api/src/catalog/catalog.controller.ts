import { Body, Controller, Get, Inject, Param, Post, Query, UseGuards } from '@nestjs/common';
import { PublicRateLimitGuard } from '../common/rate-limit.guard.js';
import { z } from 'zod';
import { CatalogService } from './catalog.service.js';

const locale = z.enum(['en', 'ar']).default('en');
const searchQ = z.object({
  store: z.string().min(1).max(40), q: z.string().max(80).optional(), theme: z.string().max(40).optional(),
  maxPriceMinor: z.coerce.number().int().positive().optional(), age: z.coerce.number().int().min(0).max(99).optional(),
  available: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
  sort: z.enum(['price_asc', 'price_desc', 'newest']).optional(), cursor: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20), locale,
});
const quoteBody = z.object({ store: z.string().min(1).max(40), lines: z.array(z.object({ set: z.string().regex(/^\d{3,12}$/), quantity: z.number().int().min(1).max(3) })).min(1).max(30) });

@Controller('v1')
@UseGuards(PublicRateLimitGuard)
export class CatalogController {
  constructor(@Inject(CatalogService) private svc: CatalogService) {}

  @Get('stores') stores() { return this.svc.listStores().then((items) => ({ items })); }

  @Get('sets') sets(@Query() q: unknown) { return this.svc.search(searchQ.parse(q)); }

  @Get('sets/:number') set(@Param('number') n: string, @Query() q: unknown) {
    const p = z.object({ store: z.string().min(1).max(40), locale }).parse(q);
    return this.svc.setDetail(n, p.store, p.locale);
  }

  /** Barcode (gtin) and set number are separate modes. Exactly one must be given. */
  @Get('lookup') lookup(@Query() q: unknown) {
    const p = z.object({ store: z.string().min(1).max(40), gtin: z.string().max(20).optional(), set: z.string().max(12).optional(), locale })
      .refine((v) => (v.gtin ? 1 : 0) + (v.set ? 1 : 0) === 1, 'Provide exactly one of gtin or set').parse(q);
    return p.gtin ? this.svc.lookupByGtin(p.store, p.gtin, p.locale) : this.svc.lookupBySet(p.store, p.set!, p.locale);
  }

  @Post('quotes') quotes(@Body() b: unknown) { const p = quoteBody.parse(b); return this.svc.quote(p.store, p.lines); }
}
