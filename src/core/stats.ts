// Summary numbers. Pure functions over the types in data.ts.

import type { DayCount } from "./data.ts";

/** Days with a date from `from` to `to`, both inclusive ("YYYY-MM-DD"). */
export function daysInRange(days: DayCount[], from: string, to: string): DayCount[] {
  return days.filter((d) => d.date >= from && d.date <= to);
}

export function activeDayCount(days: DayCount[]): number {
  return days.filter((d) => d.count > 0).length;
}

/** The busiest day; the earliest one when several tie. Null for no days or no contributions at all. */
export function bestDay(days: DayCount[]): DayCount | null {
  let best: DayCount | null = null;
  for (const d of days) {
    if (d.count > 0 && (best === null || d.count > best.count || (d.count === best.count && d.date < best.date))) best = d;
  }
  return best;
}

/** The largest number of contributions on one day; 0 for no days. */
export function peakCount(days: DayCount[]): number {
  return days.reduce((peak, d) => Math.max(peak, d.count), 0);
}
