// Fetches everything data.json needs. The only impure parts are the client and `now`, both passed in.

import { DATA_VERSION, type ContributionData } from "../core/data.ts";
import type { GraphqlClient } from "./client.ts";
import { mergeDays, mergeRepositories, normalizeSummary, normalizeYear } from "./normalize.ts";
import { REPOSITORY_ACTIVITY_QUERY, YEARS_QUERY, YEAR_SUMMARY_QUERY } from "./queries.ts";
import type { RawRepositoryActivityResponse, RawYearSummaryResponse, RawYearsResponse } from "./raw.ts";
import { dateOf, recentWindows, yearWindow } from "./windows.ts";

export interface FetchOptions {
  login: string;
  now: Date;
  /** How many days back the repository and language activity reaches. Default 365. */
  activityDays?: number;
}

const ACTIVITY_WINDOWS = 4;

export async function fetchContributionData(client: GraphqlClient, options: FetchOptions): Promise<ContributionData> {
  const { login, now } = options;
  const activityDays = options.activityDays ?? 365;
  const today = dateOf(now.toISOString());

  const yearsResponse = await client<RawYearsResponse>(YEARS_QUERY, { login });
  if (yearsResponse.user === null) {
    throw new Error(`GitHub user "${login}" was not found`);
  }
  const years = [...yearsResponse.user.contributionsCollection.contributionYears].sort((a, b) => a - b);

  // One request after another on purpose: a few dozen small calls, and it keeps us far from the
  // secondary limit on concurrent requests (https://docs.github.com/en/graphql/overview/rate-limits-and-query-limits-for-the-graphql-api).
  const totals = [];
  const dayLists = [];
  for (const year of years) {
    const { from, to } = yearWindow(year, now);
    const raw = await client<RawYearSummaryResponse>(YEAR_SUMMARY_QUERY, { login, from, to });
    const normalized = normalizeYear(year, raw);
    totals.push(normalized.totals);
    dayLists.push(normalized.days);
  }

  const windows = recentWindows(now, activityDays, ACTIVITY_WINDOWS);

  // Totals for the same last-12-months period as the repository activity, so the radar and the cards
  // match the 12-month calendar. Calendar-year totals cannot give this: the period spans two years.
  const recentRaw = await client<RawYearSummaryResponse>(YEAR_SUMMARY_QUERY, {
    login,
    from: windows[0]!.from,
    to: now.toISOString(),
  });
  const recent = normalizeSummary("the last 12 months", recentRaw).totals;

  const activity: RawRepositoryActivityResponse[] = [];
  for (const window of windows) {
    activity.push(
      await client<RawRepositoryActivityResponse>(REPOSITORY_ACTIVITY_QUERY, { login, from: window.from, to: window.to }),
    );
  }
  const { repositories, warnings } = mergeRepositories(activity);

  return {
    version: DATA_VERSION,
    login: yearsResponse.user.login,
    generatedAt: now.toISOString(),
    years: totals,
    days: mergeDays(dayLists, today),
    activityRange: { from: dateOf(windows[0]!.from), to: today },
    recent,
    repositories,
    warnings,
  };
}
