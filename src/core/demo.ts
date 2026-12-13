// Demo data: a fictional year of activity, rich enough to show what the page and the image can do (a vacation, sprints,
// a long run, a few huge days, many languages). Nothing in it is a real account: the login, the repositories and the
// numbers are made up. The same date always gives the same demo (a seeded random generator), so it can be tested.
// Pure: it takes the date of "today" and returns the same shape as a fetched data.json.

import { DATA_VERSION, type ContributionData, type DayCount, type LanguageShare, type RepositoryActivity } from "./data.ts";
import { addDays, dayNumber } from "./dates.ts";

export const DEMO_LOGIN = "octo-example";

const DAYS = 366;
const WEEKDAY_ACTIVITY = [0.22, 0.86, 0.9, 0.9, 0.86, 0.74, 0.3]; // Sunday first: the chance a day is active
/** Stretches of busy weeks (day numbers counted from the start of the year), and the factor they multiply the activity by. */
const SPRINTS = [{ from: 35, to: 62, boost: 1.5 }, { from: 196, to: 224, boost: 1.3 }, { from: 280, to: 301, boost: 1.7 }];
const VACATION = { from: 112, to: 125 }; // two weeks without any activity
const STREAK = { from: 150, to: 172 }; // 23 days in a row, weekends too
const LAST_RUN = 9; // the current run: today and the eight days before it
const SPIKES = [{ at: 48, count: 27 }, { at: 211, count: 31 }, { at: 290, count: 34 }, { at: 332, count: 22 }]; // release days
const COMMIT_SHARE = 0.68; // of a day's contributions, the share that are commits; the rest are reviews, pull requests and private work

interface DemoRepository {
  /** Null for a private repository, as in a fetched file. */
  name: string | null;
  /** Language name, color and size in bytes. The colors are the usual GitHub ones and are only cosmetic here. */
  languages: [string, string, number][];
  /** How much of the commits of the day with this number the repository gets; a repository that is "busy" in a period gets more. */
  weight: (day: number) => number;
}

const REPOSITORIES: DemoRepository[] = [
  { name: "orbit-api", languages: [["Go", "#00ADD8", 7200], ["SQL", "#e38c00", 1900], ["Dockerfile", "#384d54", 900]], weight: (d) => (d < 250 ? 3 : 1) },
  { name: "orbit-web", languages: [["TypeScript", "#3178c6", 6800], ["CSS", "#563d7c", 1700], ["HTML", "#e34c26", 1000]], weight: (d) => (d > 40 ? 3 : 0.5) },
  { name: "data-pipeline", languages: [["Python", "#3572A5", 8000], ["SQL", "#e38c00", 1200], ["Shell", "#89e051", 800]], weight: (d) => (d < 140 || d > 300 ? 2.5 : 0.7) },
  { name: "infra", languages: [["HCL", "#844FBA", 7000], ["Shell", "#89e051", 2000], ["Python", "#3572A5", 1000]], weight: (d) => (d >= 180 && d < 260 ? 3 : 0.4) },
  { name: "rust-cli", languages: [["Rust", "#dea584", 9500], ["Makefile", "#427819", 500]], weight: (d) => (d >= 140 && d < 250 ? 2.5 : 0.3) },
  { name: "dotfiles", languages: [["Lua", "#000080", 6000], ["Shell", "#89e051", 4000]], weight: () => 0.5 },
  { name: null, languages: [["Kotlin", "#A97BFF", 9000]], weight: (d) => (d > 200 ? 1.5 : 0.6) },
  { name: "docs-site", languages: [["JavaScript", "#f1e05a", 6000], ["CSS", "#563d7c", 2500], ["HTML", "#e34c26", 1500]], weight: (d) => (d > 300 ? 1.5 : 0.4) },
];

/** A small seeded random generator (mulberry32): a number in [0, 1) per call. */
function randomFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const within = (n: number, range: { from: number; to: number }): boolean => n >= range.from && n <= range.to;

/** The contributions of every day of the year that ends on `today` ("YYYY-MM-DD"). */
function dayCounts(today: string, random: () => number): DayCount[] {
  const start = addDays(today, -(DAYS - 1));
  const counts: number[] = [];
  for (let i = 0; i < DAYS; i++) {
    const weekday = (((dayNumber(addDays(start, i)) + 4) % 7) + 7) % 7; // 0 = Sunday
    const boost = SPRINTS.find((s) => within(i, s))?.boost ?? 1;
    let count = 0;
    if (!within(i, VACATION) && random() < Math.min(0.97, WEEKDAY_ACTIVITY[weekday]! * boost)) {
      count = Math.min(20, 1 + Math.floor(-Math.log(1 - random()) * 1.9 * boost));
    }
    counts.push(count);
  }
  for (let i = STREAK.from; i <= STREAK.to; i++) counts[i] = Math.max(1, counts[i]!);
  for (const edge of [STREAK.from - 1, STREAK.to + 1, DAYS - LAST_RUN - 1]) counts[edge] = 0; // the runs begin and end where they should
  for (let i = DAYS - LAST_RUN; i < DAYS; i++) counts[i] = Math.max(1, counts[i]!);
  for (const spike of SPIKES) counts[spike.at] = spike.count;
  return counts.map((count, i) => ({ date: addDays(start, i), count }));
}

/** The demo year ending on the day of `now` (UTC). */
export function demoData(now: Date): ContributionData {
  const today = now.toISOString().slice(0, 10);
  const random = randomFrom(20261212);
  const days = dayCounts(today, random);
  const total = days.reduce((sum, d) => sum + d.count, 0);

  // Spread the commits of every day over the repositories that are busy at that time.
  const perRepository: Map<string, number>[] = REPOSITORIES.map(() => new Map());
  let commits = 0;
  days.forEach((day, i) => {
    const wanted = Math.min(day.count, Math.round(day.count * COMMIT_SHARE + (random() - 0.5)));
    const weights = REPOSITORIES.map((r) => r.weight(i));
    const sum = weights.reduce((a, b) => a + b, 0);
    for (let c = 0; c < wanted; c++) {
      let pick = random() * sum;
      let index = 0;
      while (index < weights.length - 1 && pick >= weights[index]!) pick -= weights[index++]!;
      perRepository[index]!.set(day.date, (perRepository[index]!.get(day.date) ?? 0) + 1);
      commits++;
    }
  });

  const repositories: RepositoryActivity[] = REPOSITORIES.map((repo, index) => {
    const languages: LanguageShare[] = repo.languages.map(([name, color, size]) => ({ name, color, size }));
    return {
      name: repo.name === null ? null : `${DEMO_LOGIN}/${repo.name}`,
      isPrivate: repo.name === null,
      isFork: false,
      languageTotalSize: languages.reduce((sum, l) => sum + l.size, 0),
      languages,
      commitDays: [...perRepository[index]!.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, count]) => ({ date, count })),
    };
  }).filter((repo) => repo.commitDays.length > 0);

  // What is left of the total after the commits is split into the other kinds, so the parts add up to the total like GitHub's do.
  const rest = total - commits;
  const created = 3;
  const restricted = Math.round(rest * 0.45);
  const issues = Math.round(rest * 0.08);
  const reviews = Math.round(rest * 0.17);
  const pullRequests = Math.max(0, rest - created - restricted - issues - reviews);

  return {
    version: DATA_VERSION,
    login: DEMO_LOGIN,
    demo: true,
    generatedAt: `${today}T12:00:00.000Z`,
    days,
    activityRange: { from: days[0]!.date, to: today },
    recent: { total, commits, issues, pullRequests, reviews, repositories: created, restricted },
    repositories,
    warnings: [],
  };
}
