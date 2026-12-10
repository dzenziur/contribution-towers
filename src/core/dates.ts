// Calendar-date helpers on "YYYY-MM-DD" strings. Everything is UTC and has no time-of-day, so there is no
// daylight-saving or time-zone arithmetic to go wrong.

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days since 1970-01-01 for a "YYYY-MM-DD" date. Neighbouring dates differ by exactly 1. */
export function dayNumber(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Math.round(Date.UTC(year!, month! - 1, day!) / DAY_MS);
}

/** The "YYYY-MM-DD" date `days` days after (or before, when negative) `date`. */
export function addDays(date: string, days: number): string {
  return new Date((dayNumber(date) + days) * DAY_MS).toISOString().slice(0, 10);
}
