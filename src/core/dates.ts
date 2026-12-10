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

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "May 9", or "May 9, 2025" with the year. */
export function formatDate(date: string, withYear: boolean): string {
  const [year, month, day] = date.split("-").map(Number);
  return `${MONTHS[month! - 1]} ${day}${withYear ? `, ${year}` : ""}`;
}

/**
 * "May 9 → May 21"; one date for a single day. The years are left out only when both ends fall in `thisYear`,
 * so a range that reaches into an earlier year stays unambiguous.
 */
export function formatDateRange(start: string, end: string, thisYear: number): string {
  const withYear = !(start.startsWith(`${thisYear}-`) && end.startsWith(`${thisYear}-`));
  return start === end ? formatDate(start, withYear) : `${formatDate(start, withYear)} → ${formatDate(end, withYear)}`;
}
