// Turns raw GraphQL responses into the shape of data.json. Pure functions: no network, no clock, no files.

import type { DayCount, RepositoryActivity, Totals, YearTotals } from "../core/data.ts";
import { dateOf } from "./windows.ts";
import { MAX_REPOSITORIES } from "./queries.ts";
import type { RawRepositoryActivityResponse, RawYearSummaryResponse } from "./raw.ts";

/** Totals and calendar days of one summary response; `what` names the period in the error message. */
export function normalizeSummary(what: string, raw: RawYearSummaryResponse): { totals: Totals; days: DayCount[] } {
  if (raw.user === null) {
    throw new Error(`No data for ${what}: the user was not found`);
  }
  const c = raw.user.contributionsCollection;
  const days: DayCount[] = [];
  for (const week of c.contributionCalendar.weeks) {
    for (const day of week.contributionDays) {
      days.push({ date: day.date, count: day.contributionCount });
    }
  }
  return {
    totals: {
      total: c.contributionCalendar.totalContributions,
      commits: c.totalCommitContributions,
      issues: c.totalIssueContributions,
      pullRequests: c.totalPullRequestContributions,
      reviews: c.totalPullRequestReviewContributions,
      repositories: c.totalRepositoryContributions,
      restricted: c.restrictedContributionsCount,
    },
    days,
  };
}

export function normalizeYear(year: number, raw: RawYearSummaryResponse): { totals: YearTotals; days: DayCount[] } {
  const { totals, days } = normalizeSummary(`year ${year}`, raw);
  return { totals: { year, ...totals }, days };
}

/**
 * Joins the days of several years into one ascending list.
 * A calendar year's weeks can start in the previous year and end in the next, so the same date may
 * appear twice; the first one wins. Days after `today` ("YYYY-MM-DD") are dropped.
 */
export function mergeDays(lists: DayCount[][], today: string): DayCount[] {
  const byDate = new Map<string, DayCount>();
  for (const list of lists) {
    for (const day of list) {
      if (day.date <= today && !byDate.has(day.date)) {
        byDate.set(day.date, day);
      }
    }
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/**
 * Joins the repository answers of several time windows. The same repository can appear in more than one
 * window; its commit days are added up by date. Private repositories lose their name, because data.json
 * may end up in a public place.
 */
export function mergeRepositories(responses: RawRepositoryActivityResponse[]): {
  repositories: RepositoryActivity[];
  warnings: string[];
} {
  const warnings: string[] = [];
  const byName = new Map<string, RepositoryActivity & { key: string; days: Map<string, number> }>();
  let truncatedList = false;
  let truncatedDays = false;

  for (const response of responses) {
    if (response.user === null) {
      throw new Error("No repository data: the user was not found");
    }
    const items = response.user.contributionsCollection.commitContributionsByRepository;
    if (items.length >= MAX_REPOSITORIES) truncatedList = true;

    for (const item of items) {
      const repo = item.repository;
      let entry = byName.get(repo.nameWithOwner);
      if (entry === undefined) {
        const edges = repo.languages?.edges ?? [];
        entry = {
          key: repo.nameWithOwner,
          name: repo.isPrivate ? null : repo.nameWithOwner,
          isPrivate: repo.isPrivate,
          isFork: repo.isFork,
          languageTotalSize: repo.languages?.totalSize ?? 0,
          languages: edges.map((e) => ({ name: e.node.name, color: e.node.color, size: e.size })),
          commitDays: [],
          days: new Map(),
        };
        byName.set(repo.nameWithOwner, entry);
      }
      if (item.contributions.pageInfo.hasNextPage) truncatedDays = true;
      for (const node of item.contributions.nodes ?? []) {
        const date = dateOf(node.occurredAt);
        entry.days.set(date, (entry.days.get(date) ?? 0) + node.commitCount);
      }
    }
  }

  const repositories: RepositoryActivity[] = [];
  for (const entry of byName.values()) {
    const commitDays = [...entry.days.entries()]
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    repositories.push({
      name: entry.name,
      isPrivate: entry.isPrivate,
      isFork: entry.isFork,
      languageTotalSize: entry.languageTotalSize,
      languages: entry.languages,
      commitDays,
    });
  }
  const commits = (r: RepositoryActivity) => r.commitDays.reduce((sum, d) => sum + d.count, 0);
  repositories.sort((a, b) => commits(b) - commits(a));

  if (truncatedList) {
    warnings.push(`A time window returned ${MAX_REPOSITORIES} repositories, the most one call can ask for; some may be missing.`);
  }
  if (truncatedDays) {
    warnings.push("A repository had more than 100 contribution days in one window; the oldest were not fetched.");
  }
  return { repositories, warnings };
}
