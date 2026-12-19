export const CLOCK = Symbol('CLOCK');
export interface Clock { now(): Date }
export const systemClock: Clock = { now: () => new Date() };

/** Calendar day (YYYY-MM-DD) in Asia/Beirut, handles DST. */
export function beirutDayKey(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Beirut', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
