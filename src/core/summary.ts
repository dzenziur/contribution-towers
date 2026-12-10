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
}

export interface StatGroup {
  id: "contributions" | "runs";
  title: string;
  items: StatItem[];
}

/** `rangeDays` are the days of the 12-month calendar (`daysInRange` of `data.activityRange`). */
export function statGroups(data: ContributionData, rangeDays: DayCount[]): StatGroup[] {
  const today = data.generatedAt.slice(0, 10);
  const year = Number(today.slice(0, 4));
  const run = streaks(data.days, today);
  const runStat = (name: string, s: Streak): StatItem => ({
    name,
    value: String(s.length),
    unit: s.length === 1 ? "day" : "days",
    sub: s.start && s.end ? formatDateRange(s.start, s.end, year) : "none yet",
  });
  const busiest = bestDay(rangeDays);
  return [
    {
      id: "contributions",
      title: "Contributions",
      items: [
        { name: "Total", value: String(data.recent.total), unit: "", sub: formatDateRange(data.activityRange.from, data.activityRange.to, year) },
        {
          name: "Busiest day",
          value: busiest ? String(busiest.count) : "0",
          unit: "",
          sub: busiest ? formatDate(busiest.date, !busiest.date.startsWith(`${year}-`)) : "none yet",
        },
        { name: "Active days", value: String(activeDayCount(rangeDays)), unit: "", sub: "" },
      ],
    },
    { id: "runs", title: "Runs", items: [runStat("Longest run", run.longest), runStat("Current run", run.current)] },
  ];
}
