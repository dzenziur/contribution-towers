// Fictional data for the tests. "octo-example" is not a real account, and the repositories do not exist.
// Builders produce raw GraphQL responses in the exact shape GitHub sends (see src/github/raw.ts).

import type { ContributionData } from "../src/core/data.ts";
import { addDays } from "../src/core/dates.ts";
import type { RawRepositoryActivityResponse, RawRepositoryContribution, RawYearSummaryResponse, RawYearsResponse } from "../src/github/raw.ts";

export const LOGIN = "octo-example";

export function yearsResponse(years: number[]): RawYearsResponse {
  return { user: { login: LOGIN, contributionsCollection: { contributionYears: years } } };
}

/** A calendar made of the given days, grouped into weeks of at most seven. */
export function yearSummary(days: { date: string; count: number }[], extra: Partial<{ commits: number; restricted: number }> = {}): RawYearSummaryResponse {
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push({ contributionDays: days.slice(i, i + 7).map((d) => ({ date: d.date, contributionCount: d.count })) });
  }
  return {
    user: {
      contributionsCollection: {
        restrictedContributionsCount: extra.restricted ?? 0,
        totalCommitContributions: extra.commits ?? 0,
        totalIssueContributions: 1,
        totalPullRequestContributions: 2,
        totalPullRequestReviewContributions: 3,
        totalRepositoryContributions: 4,
        contributionCalendar: { totalContributions: days.reduce((sum, d) => sum + d.count, 0), weeks },
      },
    },
  };
}

export function repo(
  name: string,
  commits: { occurredAt: string; commitCount: number }[],
  options: { isPrivate?: boolean; isFork?: boolean; hasNextPage?: boolean } = {},
): RawRepositoryContribution {
  return {
    repository: {
      nameWithOwner: name,
      isPrivate: options.isPrivate ?? false,
      isFork: options.isFork ?? false,
      languages: {
        totalSize: 1000,
        edges: [
          { size: 800, node: { name: "TypeScript", color: "#3178c6" } },
          { size: 150, node: { name: "CSS", color: null } },
        ],
      },
    },
    contributions: { pageInfo: { hasNextPage: options.hasNextPage ?? false }, nodes: commits },
  };
}

export function activity(...repos: RawRepositoryContribution[]): RawRepositoryActivityResponse {
  return { user: { contributionsCollection: { commitContributionsByRepository: repos } } };
}

// ---- A complete, fictional data.json for the renderer tests ----

/** One year of days ending 2026-12-10 with a simple repeating pattern, and a few repositories. */
export function sampleData(overrides: Partial<ContributionData> = {}): ContributionData {
  const to = "2026-12-10";
  const from = addDays(to, -365);
  const days = Array.from({ length: 366 }, (_, i) => ({ date: addDays(from, i), count: i % 5 === 0 ? 0 : (i * 7) % 11 }));
  const commitDays = days.filter((d) => d.count > 0).map((d) => ({ date: d.date, count: d.count }));
  return {
    version: 1,
    login: LOGIN,
    generatedAt: `${to}T12:00:00.000Z`,
    years: [],
    days,
    activityRange: { from, to },
    recent: { total: days.reduce((s, d) => s + d.count, 0), commits: 300, issues: 4, pullRequests: 20, reviews: 7, repositories: 3, restricted: 0 },
    repositories: [
      {
        name: `${LOGIN}/alpha`,
        isPrivate: false,
        isFork: false,
        languageTotalSize: 1000,
        languages: [
          { name: "TypeScript", color: "#3178c6", size: 700 },
          { name: "<script>alert(1)</script>", color: "#ff0000", size: 300 },
        ],
        commitDays,
      },
      { name: null, isPrivate: true, isFork: false, languageTotalSize: 100, languages: [{ name: "Python", color: "#3572a5", size: 100 }], commitDays: commitDays.slice(0, 20) },
    ],
    warnings: [],
    ...overrides,
  };
}
