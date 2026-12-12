// Fetches everything data.json needs: the last 12 months only, in five calls (one summary, four repository windows).
// The only impure parts are the client and `now`, both passed in.

import { DATA_VERSION, type ContributionData } from "../core/data.ts";
import type { GraphqlClient } from "./client.ts";
import { daysWithin, mergeRepositories, normalizeSummary } from "./normalize.ts";
import { REPOSITORY_ACTIVITY_QUERY, SUMMARY_QUERY } from "./queries.ts";
import type { RawRepositoryActivityResponse, RawSummaryResponse } from "./raw.ts";
import { dateOf, recentWindows } from "./windows.ts";

export interface FetchOptions {
  login: string;
  now: Date;
  /** How many days back everything reaches (the calendar, the totals, the repository activity). Default 365, which is 366 calendar days with both ends. */
  activityDays?: number;
}

const ACTIVITY_WINDOWS = 4;

export async function fetchContributionData(client: GraphqlClient, options: FetchOptions): Promise<ContributionData> {
  const { login, now } = options;
  const activityDays = options.activityDays ?? 365;
  const today = dateOf(now.toISOString());

  // The page shows the last 12 months, so nothing older is fetched. The window starts the same day a year ago and
  // crosses the new year when it has to, so in January it holds January and the 11 months before it.
  const windows = recentWindows(now, activityDays, ACTIVITY_WINDOWS);
  const from = windows[0]!.from;

  // One call covers the whole period (a contributionsCollection reaches at most a year).
  const summaryRaw = await client<RawSummaryResponse>(SUMMARY_QUERY, { login, from, to: now.toISOString() });
  if (summaryRaw.user === null) {
    throw new Error(`GitHub user "${login}" was not found`);
  }
  const summary = normalizeSummary("the last 12 months", summaryRaw);

  // One request after another on purpose: a few small calls, and it keeps us far from the
  // secondary limit on concurrent requests (https://docs.github.com/en/graphql/overview/rate-limits-and-query-limits-for-the-graphql-api).
  const activity: RawRepositoryActivityResponse[] = [];
  for (const window of windows) {
    activity.push(
      await client<RawRepositoryActivityResponse>(REPOSITORY_ACTIVITY_QUERY, { login, from: window.from, to: window.to }),
    );
  }
  const { repositories, warnings } = mergeRepositories(activity);

  return {
    version: DATA_VERSION,
    login: summary.login,
    generatedAt: now.toISOString(),
    days: daysWithin(summary.days, dateOf(from), today),
    activityRange: { from: dateOf(from), to: today },
    recent: summary.totals,
    repositories,
    warnings,
  };
}
