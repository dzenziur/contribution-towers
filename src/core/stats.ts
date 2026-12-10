// Summary numbers and radar axes. Pure functions over the types in data.ts.

import type { DayCount, Totals, YearTotals } from "./data.ts";

/** Adds the totals of several years. An empty list gives all zeros. */
export function sumTotals(years: YearTotals[]): Totals {
  const sum: Totals = { total: 0, commits: 0, issues: 0, pullRequests: 0, reviews: 0, repositories: 0, restricted: 0 };
  for (const year of years) {
    sum.total += year.total;
    sum.commits += year.commits;
    sum.issues += year.issues;
    sum.pullRequests += year.pullRequests;
    sum.reviews += year.reviews;
    sum.repositories += year.repositories;
    sum.restricted += year.restricted;
  }
  return sum;
}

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

export interface RadarAxis {
  name: string;
  /** The real count, to print on the label. */
  value: number;
  /** 0..1, for the distance from the center: square root of the share of the largest axis. */
  scaled: number;
}

/**
 * The five axes in drawing order. Values are scaled by square root so that small kinds of activity stay
 * visible next to commits, which are usually far more numerous; the real counts are kept in `value`.
 */
export function radarAxes(totals: Totals): RadarAxis[] {
  const axes = [
    { name: "Commits", value: totals.commits },
    { name: "Issues", value: totals.issues },
    { name: "Pull requests", value: totals.pullRequests },
    { name: "Reviews", value: totals.reviews },
    { name: "Repositories", value: totals.repositories },
  ];
  const max = Math.max(...axes.map((a) => a.value));
  return axes.map((a) => ({ ...a, scaled: max > 0 ? Math.sqrt(a.value / max) : 0 }));
}
