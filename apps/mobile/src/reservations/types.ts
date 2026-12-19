export type ResStatus = 'pending' | 'ready' | 'declined' | 'cancelled' | 'collected' | 'expired';
export type Reservation = {
  id: string; ref: string; status: ResStatus; store: { slug: string; name: string };
  subtotal: { priceMinor: number; currency: string }; payment: 'pay_at_store';
  pickupCode: string | null; pendingExpiresAt: string | null; collectBy: string | null; createdAt: string;
  lines: { set: string; name: string; imageKey: string | null; quantity: number; unit: { priceMinor: number; currency: string } }[];
};
export type ChangedLine = { set: string; reason?: string; was?: { version: number }; now?: { priceMinor: number | null; version: number }; stock?: string; requested?: number; available?: number };
export type ReserveErrorCode = 'QUOTE_CHANGED' | 'INSUFFICIENT_STOCK' | 'TOO_MANY_OPEN_RESERVATIONS' | 'RESERVATIONS_UNAVAILABLE' | 'IDEMPOTENCY_KEY_REUSED' | 'UNAUTHORIZED' | 'OFFLINE' | 'UNEXPECTED';
export class ReserveError extends Error { constructor(public code: ReserveErrorCode, public lines: ChangedLine[] = []) { super(code); } }
export interface ReservationsClient {
  create(token: string, p: { store: string; lines: { set: string; quantity: number; offerVersion: number }[]; key: string }): Promise<Reservation>;
  get(token: string, id: string): Promise<Reservation>;
  list(token: string): Promise<Reservation[]>;
  cancel(token: string, id: string): Promise<Reservation>;
}
