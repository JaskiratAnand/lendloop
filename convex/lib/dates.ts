/**
 * Loans are booked by calendar day, so dates are stored as `YYYY-MM-DD` strings.
 * They sort lexicographically, which makes them safe to compare with < and >.
 */

/** One neighborhood, one time zone: this decides when "today" starts. */
export const NEIGHBORHOOD_TIME_ZONE = "UTC";

const DAY_MS = 24 * 60 * 60 * 1000;

export function toIsoDate(timestamp: number): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: NEIGHBORHOOD_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(timestamp);
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function getToday(): string {
  return toIsoDate(Date.now());
}

/** True only for real calendar dates: rejects 2026-02-30 as well as "soon". */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value)
  );
}

export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS,
  );
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

/** Every month from the one day to the other, like "2026-06". */
export function monthsBetween(from: string, to: string): string[] {
  const months: string[] = [];
  let month = from.slice(0, 7);
  while (month <= to.slice(0, 7)) {
    months.push(month);
    month = addDays(`${month}-28`, 4).slice(0, 7);
  }
  return months;
}
