export type StockStatus = 'in_stock' | 'low_stock' | 'sold_out' | 'unknown';
/** priceMinor is null when the price is unknown or suppressed. Never render null as 0. */
export type BranchView = {
  carried: boolean;
  stock: { status: StockStatus; observedAt: string | null };
  offer: { priceMinor: number | null; currency: string; version: number; observedAt: string | null; freshness: 'current' | 'suppressed'; listPriceMinor?: number } | null;
};
export type Store = { slug: string; name: string };
export type StoreBranch = { store: string; name: string; branch: BranchView };
export type LookupResult = {
  gtin14: string | null; set: string; name: string; theme: string; imageKey: string | null;
  status: 'carried' | 'not_carried'; branch: BranchView; stores: StoreBranch[];
};
export type SetDetail = LookupResult & { pieces: number | null; minAge: number | null };

export type ClientErrorCode = 'INVALID_GTIN' | 'BARCODE_UNKNOWN' | 'SET_UNKNOWN' | 'PRICE_AUTHORITY_UNAVAILABLE' | 'OFFLINE' | 'UNEXPECTED';
export class ClientError extends Error {
  constructor(public code: ClientErrorCode, message = code) { super(message); }
}

/** One interface, two implementations (fixture, live API). Screens never know which. */
export interface DataClient {
  stores(): Promise<Store[]>;
  lookupByGtin(store: string, gtin: string, signal?: AbortSignal): Promise<LookupResult>;
  lookupBySet(store: string, set: string, signal?: AbortSignal): Promise<LookupResult>;
}
