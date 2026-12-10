// Language estimate. GitHub does not say which language a commit was in, so this is an ESTIMATE:
// the commits a repository got on a day are split by that repository's language shares (bytes of code).
// A TypeScript-only repository counts fully as TypeScript even if a commit only touched a README.

import type { DayCount, RepositoryActivity } from "./data.ts";

export const OTHER_COLOR = "#8b949e";
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export interface LanguageUsage {
  name: string;
  color: string;
  /** Estimated commits; fractional because a commit is split between languages. */
  commits: number;
  /** Estimated commits per "YYYY-MM-DD". */
  days: Record<string, number>;
  /** True only for the last entry, which collects activity with no language data. */
  other: boolean;
}

export const OTHER_NAME = "Other activity";

/**
 * Languages sorted by estimated commits, most first, followed by one `other` entry.
 *
 * `other` is whatever the calendar counted on a day beyond the commits attributed to a language: private
 * activity, issues, pull requests, reviews, and commits in repositories without language data. That way
 * every active day in the range shows up in some entry.
 *
 * Shares are normalized over the languages GitHub listed (the top ten per repository), so each commit is
 * fully distributed and the small remainder is not lost.
 *
 * @param range days outside it (inclusive "YYYY-MM-DD" bounds) are ignored for `other`; `repositories`
 *   already cover exactly this range.
 */
export function estimateLanguages(
  repositories: RepositoryActivity[],
  days: DayCount[],
  range: { from: string; to: string },
): LanguageUsage[] {
  const byName = new Map<string, LanguageUsage>();
  const attributed = new Map<string, number>();

  for (const repo of repositories) {
    const listed = repo.languages.reduce((sum, l) => sum + l.size, 0);
    if (listed <= 0) continue;
    for (const day of repo.commitDays) {
      attributed.set(day.date, (attributed.get(day.date) ?? 0) + day.count);
      for (const language of repo.languages) {
        const weight = (day.count * language.size) / listed;
        let usage = byName.get(language.name);
        if (usage === undefined) {
          usage = { name: language.name, color: language.color !== null && HEX_COLOR.test(language.color) ? language.color : OTHER_COLOR, commits: 0, days: {}, other: false };
          byName.set(language.name, usage);
        }
        usage.commits += weight;
        usage.days[day.date] = (usage.days[day.date] ?? 0) + weight;
      }
    }
  }

  const other: LanguageUsage = { name: OTHER_NAME, color: OTHER_COLOR, commits: 0, days: {}, other: true };
  for (const day of days) {
    if (day.date < range.from || day.date > range.to) continue;
    const rest = day.count - (attributed.get(day.date) ?? 0);
    // A negative rest means more commits were attributed than the calendar counted (for example a
    // day-boundary mismatch); never show negative activity.
    if (rest > 0) {
      other.days[day.date] = rest;
      other.commits += rest;
    }
  }

  const languages = [...byName.values()].sort((a, b) => b.commits - a.commits);
  return [...languages, other];
}

export interface LanguageSlice {
  name: string;
  color: string;
  /** Share of the estimated commits that have a language, 0..1. The shares of all slices add up to 1. */
  share: number;
}

export const OTHER_LANGUAGES_NAME = "Other";

/**
 * The languages as pie slices. The `other` entry (activity without language data) is left out: it is not a
 * language. The `max` biggest languages get their own slice; whatever is left is summed into one
 * "Other" slice. Empty when there is no language data.
 */
export function languageSlices(languages: LanguageUsage[], max: number): LanguageSlice[] {
  const real = languages.filter((l) => !l.other && l.commits > 0).sort((a, b) => b.commits - a.commits);
  const total = real.reduce((sum, l) => sum + l.commits, 0);
  if (total <= 0) return [];
  const slices = real.slice(0, max).map((l) => ({ name: l.name, color: l.color, share: l.commits / total }));
  const rest = real.slice(max).reduce((sum, l) => sum + l.commits, 0);
  if (rest > 0) slices.push({ name: OTHER_LANGUAGES_NAME, color: OTHER_COLOR, share: rest / total });
  return slices;
}
