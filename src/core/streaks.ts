// Streaks: runs of consecutive days with at least one contribution. Pure; `today` is passed in.

import type { DayCount } from "./data.ts";
import { addDays, dayNumber } from "./dates.ts";

export interface Streak {
  length: number;
  /** First and last date of the run; null when the length is 0. */
  start: string | null;
  end: string | null;
}

export interface Streaks {
  current: Streak;
  longest: Streak;
}

const NONE: Streak = { length: 0, start: null, end: null };

/**
 * `days` need not be sorted; a date missing from the list counts as a day without contributions.
 *
 * - Longest: the longest run anywhere in `days`. When two runs are equally long, the earlier one is reported.
 * - Current: the run that ends today, or ends yesterday when today has nothing yet (the day is not over,
 *   so it does not break the streak). If neither day has contributions, the current streak is 0.
 */
export function streaks(days: DayCount[], today: string): Streaks {
  const counts = new Map<string, number>();
  for (const day of days) {
    counts.set(day.date, (counts.get(day.date) ?? 0) + day.count);
  }
  const active = [...counts.entries()]
    .filter(([, count]) => count > 0)
    .map(([date]) => date)
    .sort();

  let longest = NONE;
  let runStart = "";
  let runLength = 0;
  let previous = "";
  for (const date of active) {
    if (runLength > 0 && dayNumber(date) === dayNumber(previous) + 1) {
      runLength++;
    } else {
      runStart = date;
      runLength = 1;
    }
    previous = date;
    if (runLength > longest.length) {
      longest = { length: runLength, start: runStart, end: date };
    }
  }

  const isActive = (date: string) => (counts.get(date) ?? 0) > 0;
  let cursor = isActive(today) ? today : addDays(today, -1);
  let current = NONE;
  if (isActive(cursor)) {
    const end = cursor;
    let length = 0;
    while (isActive(cursor)) {
      length++;
      cursor = addDays(cursor, -1);
    }
    current = { length, start: addDays(cursor, 1), end };
  }
  return { current, longest };
}
