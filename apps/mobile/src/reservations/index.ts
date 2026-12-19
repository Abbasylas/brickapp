import { makeLiveReservations } from './live';
import { makeDevReservations } from './dev';
import type { ReservationsClient } from './types';
const url = process.env.EXPO_PUBLIC_API_URL;
export const reservations: ReservationsClient = url ? makeLiveReservations(url) : __DEV__ ? makeDevReservations() : (() => { throw new Error('EXPO_PUBLIC_API_URL is required in release builds'); })();
export * from './types';
