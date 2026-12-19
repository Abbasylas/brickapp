import type { Config } from '../config.js';

export type StockStatus = 'in_stock' | 'low_stock' | 'sold_out' | 'unknown';

export type OfferView = {
  priceMinor: number | null; currency: string; version: number; observedAt: string;
  freshness: 'current' | 'suppressed'; listPriceMinor?: number;
};
export type BranchView = {
  carried: boolean;
  stock: { status: StockStatus; observedAt: string | null };
  offer: OfferView | null;
};

type OfferRow = {
  priceMinor: bigint; currency: string; promoPriceMinor: bigint | null; promoFrom: Date | null; promoTo: Date | null;
  observedAt: Date; sourceVersion: number;
} | null | undefined;
type InvRow = { onHand: number; reserved: number; observedAt: Date } | null | undefined;

export function stockStatus(inv: InvRow, lowThreshold: number): StockStatus {
  if (!inv) return 'unknown';
  const avail = inv.onHand - inv.reserved;
  return avail <= 0 ? 'sold_out' : avail <= lowThreshold ? 'low_stock' : 'in_stock';
}

/** Pure: builds the authoritative view for one (store, set). Unknown price is never 0. */
export function buildBranchView(offer: OfferRow, inv: InvRow, cfg: Pick<Config, 'LOW_STOCK_THRESHOLD' | 'PRICE_FRESHNESS_LIMIT_MIN'>, now: Date): BranchView {
  const carried = !!offer || !!inv;
  let offerView: OfferView | null = null;
  if (offer) {
    const ageMin = (now.getTime() - offer.observedAt.getTime()) / 60000;
    const promoActive = offer.promoPriceMinor != null && (!offer.promoFrom || offer.promoFrom <= now) && (!offer.promoTo || offer.promoTo >= now);
    const eff = promoActive ? offer.promoPriceMinor! : offer.priceMinor;
    offerView = {
      priceMinor: Number(eff), currency: offer.currency, version: offer.sourceVersion,
      observedAt: offer.observedAt.toISOString(),
      freshness: ageMin > cfg.PRICE_FRESHNESS_LIMIT_MIN ? 'suppressed' : 'current',
      ...(promoActive ? { listPriceMinor: Number(offer.priceMinor) } : {}),
    };
    if (offerView.freshness === 'suppressed') { // do not make a current-price claim
      offerView = { ...offerView, priceMinor: null }; // never 0: unknown is not free
      delete offerView.listPriceMinor;
    }
  }
  return {
    carried,
    stock: { status: stockStatus(inv, cfg.LOW_STOCK_THRESHOLD), observedAt: inv ? inv.observedAt.toISOString() : null },
    offer: offerView,
  };
}
