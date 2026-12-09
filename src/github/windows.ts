// Time windows for the queries. All in UTC, as ISO 8601 strings. Pure functions, easy to test.

const DAY_MS = 24 * 60 * 60 * 1000;

export interface Window {
  from: string;
  to: string;
}

/** The whole calendar year in UTC; for the current year the end is `now`. */
export function yearWindow(year: number, now: Date): Window {
  const start = Date.UTC(year, 0, 1);
  const end = Math.min(Date.UTC(year, 11, 31, 23, 59, 59), now.getTime());
  return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
}

/**
 * The last `days` days up to `now`, cut into `parts` windows that do not overlap.
 * With 365 days in 4 parts every window is about 91 days, so one repository has at most ~92 contribution
 * days per window and the first 100 nodes always contain all of them.
 */
export function recentWindows(now: Date, days: number, parts: number): Window[] {
  const end = now.getTime();
  const start = end - days * DAY_MS;
  const step = (end - start) / parts;
  const result: Window[] = [];
  for (let i = 0; i < parts; i++) {
    const from = Math.round(start + i * step);
    // The next window starts one second later, so a timestamp is never counted twice.
    const to = i === parts - 1 ? end : Math.round(start + (i + 1) * step) - 1000;
    result.push({ from: new Date(from).toISOString(), to: new Date(to).toISOString() });
  }
  return result;
}

/** "YYYY-MM-DD" of an ISO timestamp, in UTC. */
export function dateOf(iso: string): string {
  return iso.slice(0, 10);
}
