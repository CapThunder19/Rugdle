/** Day numbering, safe to use in the browser. Day #1 is 1 Dec 2026 (UTC). */
export const EPOCH_MS = Date.UTC(2026, 11, 1);
const DAY_MS = 86_400_000;

export function dayNumber(now = Date.now()): number {
  return Math.floor((now - EPOCH_MS) / DAY_MS) + 1;
}
export function dayStartMs(day: number): number {
  return EPOCH_MS + (day - 1) * DAY_MS;
}
export function dayDate(day: number): string {
  return new Date(dayStartMs(day)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}
