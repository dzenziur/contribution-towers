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

/** The smallest share a bar is drawn with, so a row with a few commits does not vanish (1.5% is 3 px of the image's 200 px track). */
export const MIN_BAR_SHARE = 0.015;

/**
 * The share of every row of the list, for its bar: the row's contributions divided by the total of the list, 0 to 1. The rows of the
 * list add up to what the calendar counted, so a full bar is all the contributions and the bars of the list add up to the whole
 * track. A row with commits gets at least `MIN_BAR_SHARE`. Both the page and the image draw their bars from this.
 */
export function barShares(list: LanguageUsage[]): number[] {
  const total = list.reduce((sum, l) => sum + l.commits, 0);
  return list.map((l) => (total > 0 && l.commits > 0 ? Math.max(MIN_BAR_SHARE, l.commits / total) : 0));
}

/** The amount shown next to a language: its estimated commits, or for "Other activity" the contributions that have no language. */
export function languageAmount(language: LanguageUsage): string {
  const count = Math.round(language.commits);
  return language.other ? `${count} contribution${count === 1 ? "" : "s"}` : `~${count} commit${count === 1 ? "" : "s"}`;
}

/**
 * The hover text of the "Other activity" row. It is the same for every account and every amount of data: it names no numbers and
 * no language, only what kind of thing the row holds.
 */
export function otherActivityHint(): string {
  return "Everything not counted under a language in the list: commits to less common languages or to no language at all (text, documentation, configuration), and the other contributions GitHub counts, such as pull requests, issues, reviews and private work.";
}

/** Shown above the list when no commit could be tied to a language (only issues, reviews and the like, or a new account). */
export const NO_LANGUAGE_NOTE = "No commits with language data yet";

/** True when at least one real language (not "Other activity") is in the list. When it is false the list shows `NO_LANGUAGE_NOTE`. */
export function hasNamedLanguage(list: LanguageUsage[]): boolean {
  return list.some((l) => !l.other && l.commits > 0);
}

/** How many languages the list on the page shows by name. With "Other activity" that is ten rows at most. */
export const MAX_LISTED_LANGUAGES = 9;

/**
 * The rows of the language list on the page. Up to `max` languages are listed by name; with more, the smallest ones do not get
 * a row of their own: their estimated commits and their days are added to "Other activity", which then also stands for them.
 * That keeps the card as tall as the calendar. The input is not changed; languages without commits are dropped.
 */
export function listedLanguages(languages: LanguageUsage[], max: number = MAX_LISTED_LANGUAGES): LanguageUsage[] {
  const real = languages.filter((l) => !l.other && l.commits > 0).sort((a, b) => b.commits - a.commits);
  const others = languages.filter((l) => l.other);
  if (real.length <= max) return [...real, ...others];
  const folded = real.slice(max);
  const merged = others.map((entry) => {
    const days: Record<string, number> = { ...entry.days };
    for (const language of folded) for (const [date, count] of Object.entries(language.days)) days[date] = (days[date] ?? 0) + count;
    return { ...entry, commits: entry.commits + folded.reduce((sum, l) => sum + l.commits, 0), days };
  });
  return [...real.slice(0, max), ...merged];
}
