// The numbers of the summary cards as plain data, so the interactive page and the README image
// show exactly the same words: two groups, "Contributions" and "Runs". Pure functions over data.ts.

import type { ContributionData, DayCount } from "./data.ts";
import { formatDate, formatDateRange } from "./dates.ts";
import { activeDayCount, bestDay } from "./stats.ts";
import { streaks, type Streak } from "./streaks.ts";

export interface StatItem {
  name: string;
  value: string;
  /** Small word after the number ("days"); empty when there is none. */
  unit: string;
  /** A date or a date range under the name; empty when there is none. */
  sub: string;
  /**
   * The same days as `sub`, as inclusive "YYYY-MM-DD" bounds, for highlighting them on the calendar; absent when `sub` is not
   * a period of days. `kind` is "day" for one particular day (it opens that day's card) and "run" for a run of days.
   */
  range?: { from: string; to: string; kind: "day" | "run" };
}

export interface StatGroup {
  id: "contributions" | "runs";
  title: string;
  items: StatItem[];
}

/** `rangeDays` are the days of the 12-month calendar (`daysInRange` of `data.activityRange`); every number here is about those days only. */
export function statGroups(data: ContributionData, rangeDays: DayCount[]): StatGroup[] {
  const today = data.generatedAt.slice(0, 10);
  const year = Number(today.slice(0, 4));
  const run = streaks(rangeDays, today); // the runs, like the other numbers, are counted over the months of the calendar only
  const runStat = (name: string, s: Streak): StatItem => ({
    name,
    value: String(s.length),
    unit: s.length === 1 ? "day" : "days",
    sub: s.start && s.end ? formatDateRange(s.start, s.end, year) : "none yet",
    ...(s.start && s.end ? { range: { from: s.start, to: s.end, kind: "run" as const } } : {}),
  });
  const busiest = bestDay(rangeDays);
  // The label names the first and the last day that are really in the calendar: GitHub's calendar may start a day after the date asked for.
  const first = rangeDays[0]?.date ?? data.activityRange.from;
  const last = rangeDays[rangeDays.length - 1]?.date ?? data.activityRange.to;
  return [
    {
      id: "contributions",
      title: "Contributions",
      items: [
        { name: "Total", value: String(data.recent.total), unit: "", sub: formatDateRange(first, last, year) },
        {
          name: "Busiest day",
          value: busiest ? String(busiest.count) : "0",
          unit: "",
          sub: busiest ? formatDate(busiest.date, !busiest.date.startsWith(`${year}-`)) : "none yet",
          ...(busiest ? { range: { from: busiest.date, to: busiest.date, kind: "day" as const } } : {}),
        },
        { name: "Active days", value: String(activeDayCount(rangeDays)), unit: "", sub: "" },
      ],
    },
    { id: "runs", title: "Runs", items: [runStat("Longest run", run.longest), runStat("Current run", run.current)] },
  ];
}
