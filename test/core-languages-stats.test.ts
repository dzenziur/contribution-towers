import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { DayCount, RepositoryActivity } from "../src/core/data.ts";
import { barShares, estimateLanguages, hasNamedLanguage, languageAmount, listedLanguages, MIN_BAR_SHARE, NO_LANGUAGE_NOTE, OTHER_COLOR, otherActivityHint, type LanguageUsage } from "../src/core/languages.ts";
import { activeDayCount, bestDay, daysInRange, peakCount } from "../src/core/stats.ts";

function repository(languages: { name: string; size: number; color?: string | null }[], commitDays: DayCount[]): RepositoryActivity {
  return {
    name: "octo-example/alpha",
    isPrivate: false,
    isFork: false,
    languageTotalSize: languages.reduce((sum, l) => sum + l.size, 0),
    languages: languages.map((l) => ({ name: l.name, color: l.color === undefined ? "#112233" : l.color, size: l.size })),
    commitDays,
  };
}

const RANGE = { from: "2026-06-01", to: "2026-06-30" };

describe("estimateLanguages", () => {
  it("splits a day's commits by language share and sorts by commits", () => {
    const repo = repository([{ name: "TypeScript", size: 750 }, { name: "CSS", size: 250 }], [{ date: "2026-06-02", count: 4 }]);
    const result = estimateLanguages([repo], [{ date: "2026-06-02", count: 4 }], RANGE);

    assert.deepEqual(result.map((l) => l.name), ["TypeScript", "CSS", "Other activity"]);
    assert.equal(result[0]?.commits, 3);
    assert.equal(result[1]?.commits, 1);
    assert.equal(result[0]?.days["2026-06-02"], 3);
    assert.equal(result[2]?.other, true);
    assert.equal(result[2]?.commits, 0);
  });

  it("normalizes over the listed languages so no commit is lost", () => {
    // languageTotalSize says 1000, but only 600 bytes are listed (the rest was beyond the top ten).
    const repo = repository([{ name: "A", size: 300 }, { name: "B", size: 300 }], [{ date: "2026-06-02", count: 2 }]);
    repo.languageTotalSize = 1000;
    const result = estimateLanguages([repo], [{ date: "2026-06-02", count: 2 }], RANGE);
    const attributed = result.filter((l) => !l.other).reduce((sum, l) => sum + l.commits, 0);
    assert.equal(attributed, 2);
  });

  it("puts what the calendar counted beyond the commits into the other entry", () => {
    const repo = repository([{ name: "TypeScript", size: 1 }], [{ date: "2026-06-02", count: 2 }]);
    const calendar = [
      { date: "2026-06-02", count: 5 }, // 2 commits attributed, 3 left
      { date: "2026-06-03", count: 4 }, // nothing attributed (for example private work)
      { date: "2026-06-04", count: 0 },
    ];
    const other = estimateLanguages([repo], calendar, RANGE).at(-1);

    assert.equal(other?.commits, 7);
    assert.deepEqual(other?.days, { "2026-06-02": 3, "2026-06-03": 4 });
    assert.equal(other?.color, OTHER_COLOR);
  });

  it("ignores calendar days outside the range for the other entry", () => {
    const other = estimateLanguages([], [{ date: "2025-01-01", count: 9 }, { date: "2026-06-05", count: 1 }], RANGE).at(-1);
    assert.equal(other?.commits, 1);
  });

  it("never reports negative activity when more was attributed than the calendar counted", () => {
    const repo = repository([{ name: "TypeScript", size: 1 }], [{ date: "2026-06-02", count: 5 }]);
    const other = estimateLanguages([repo], [{ date: "2026-06-02", count: 3 }], RANGE).at(-1);
    assert.equal(other?.commits, 0);
    assert.deepEqual(other?.days, {});
  });

  it("skips repositories without language data, leaving their commits to the other entry", () => {
    const repo = repository([], [{ date: "2026-06-02", count: 2 }]);
    const result = estimateLanguages([repo], [{ date: "2026-06-02", count: 2 }], RANGE);
    assert.equal(result.length, 1);
    assert.equal(result[0]?.commits, 2);
  });

  it("adds the same language from several repositories and gives a null color the neutral one", () => {
    const a = repository([{ name: "Shell", size: 1, color: null }], [{ date: "2026-06-02", count: 1 }]);
    const b = repository([{ name: "Shell", size: 1, color: null }], [{ date: "2026-06-02", count: 2 }, { date: "2026-06-03", count: 1 }]);
    const shell = estimateLanguages([a, b], [], RANGE)[0];
    assert.equal(shell?.commits, 4);
    assert.equal(shell?.days["2026-06-02"], 3);
    assert.equal(shell?.color, OTHER_COLOR);
  });

  it("returns only the other entry for no repositories", () => {
    const result = estimateLanguages([], [], RANGE);
    assert.equal(result.length, 1);
    assert.equal(result[0]?.other, true);
  });
});

describe("day statistics", () => {
  const days = [
    { date: "2026-06-01", count: 0 },
    { date: "2026-06-02", count: 3 },
    { date: "2026-06-03", count: 7 },
    { date: "2026-06-04", count: 1 },
  ];

  it("picks days in an inclusive range", () => {
    assert.deepEqual(daysInRange(days, "2026-06-02", "2026-06-03").map((d) => d.date), ["2026-06-02", "2026-06-03"]);
  });

  it("counts active days and finds the peak", () => {
    assert.equal(activeDayCount(days), 3);
    assert.equal(peakCount(days), 7);
    assert.equal(peakCount([]), 0);
    assert.equal(activeDayCount([]), 0);
  });
});

describe("language colors", () => {
  it("replaces a color that is not #rrggbb, because it ends up in markup", () => {
    const repo = repository([{ name: "Odd", size: 1, color: '"><script>' }], [{ date: "2026-06-02", count: 1 }]);
    assert.equal(estimateLanguages([repo], [], RANGE)[0]?.color, OTHER_COLOR);
  });
});

describe("languageAmount", () => {
  const usage = (commits: number, other = false): LanguageUsage => ({ name: "X", color: "#112233", commits, days: {}, other });

  it("says estimated commits for a language, rounded, with the singular for one", () => {
    assert.equal(languageAmount(usage(158.4)), "~158 commits");
    assert.equal(languageAmount(usage(1.2)), "~1 commit");
    assert.equal(languageAmount(usage(0.4)), "~0 commits");
  });

  it("says contributions, not commits, for the other activity", () => {
    assert.equal(languageAmount(usage(178, true)), "178 contributions");
    assert.equal(languageAmount(usage(1, true)), "1 contribution");
  });
});

describe("bestDay", () => {
  const days: DayCount[] = [{ date: "2026-06-01", count: 2 }, { date: "2026-06-02", count: 5 }, { date: "2026-06-03", count: 5 }, { date: "2026-06-04", count: 0 }];

  it("picks the busiest day, the earliest on a tie, and none when nothing happened", () => {
    assert.equal(bestDay(days)?.date, "2026-06-02");
    assert.equal(bestDay([{ date: "2026-06-04", count: 0 }]), null);
    assert.equal(bestDay([]), null);
  });
});


describe("listedLanguages", () => {
  const usage = (name: string, commits: number, days: Record<string, number> = {}, other = false): LanguageUsage => ({ name, color: "#112233", commits, days, other });
  const twelve = Array.from({ length: 12 }, (_, i) => usage(`L${i + 1}`, 120 - i * 10, { [`2026-06-${String(i + 1).padStart(2, "0")}`]: 1 }));
  const other = usage("Other activity", 50, { "2026-06-30": 2 }, true);

  it("lists every language when there are not more than the limit, biggest first, with the other activity last", () => {
    const entries = listedLanguages([usage("S", 1), usage("L", 9), other, usage("M", 5)], 9);
    assert.deepEqual(entries.map((l) => l.name), ["L", "M", "S", "Other activity"]);
    assert.equal(listedLanguages([...twelve.slice(0, 9), other]).length, 10, "nine languages and the other activity make ten rows");
    assert.equal(entries.at(-1)?.commits, 50, "the other activity is untouched when nothing is folded");
  });

  it("keeps the nine biggest by name and has no row of its own for the rest: ten rows at most", () => {
    const entries = listedLanguages([...twelve, other]);
    assert.equal(entries.length, 10);
    assert.deepEqual(entries.slice(0, 9).map((l) => l.name), ["L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8", "L9"]);
    assert.equal(entries[9]?.name, "Other activity");
  });

  it("adds the commits and the days of the smaller languages to the other activity", () => {
    const merged = listedLanguages([...twelve, other]).at(-1);
    assert.equal(merged?.commits, 50 + 30 + 20 + 10);
    assert.equal(merged?.other, true);
    assert.deepEqual(Object.keys(merged?.days ?? {}).sort(), ["2026-06-10", "2026-06-11", "2026-06-12", "2026-06-30"]);
    const shared = listedLanguages([usage("A", 9, { d: 2 }), usage("B", 8, { d: 3, e: 1 }), usage("C", 7, { d: 4 }), usage("O", 5, { d: 1 }, true)], 1).at(-1);
    assert.deepEqual(shared?.days, { d: 1 + 3 + 4, e: 1 }, "a day shared by several languages is summed");
  });

  it("folds even a single language over the limit", () => {
    const entries = listedLanguages([...twelve.slice(0, 10), other]);
    assert.equal(entries.length, 10);
    assert.equal(entries.at(-1)?.commits, 50 + 30);
  });

  it("does not change its input and drops languages without commits", () => {
    const input = [...twelve, other, usage("Z", 0)];
    const copy = structuredClone(input);
    listedLanguages(input);
    assert.deepEqual(input, copy);
    assert.ok(!listedLanguages(input, 20).some((l) => l.name === "Z"));
  });
});

describe("otherActivityHint", () => {
  const text = otherActivityHint();

  it("names every kind of thing the row holds, and no number, language or account", () => {
    assert.match(text, /^Everything not counted under a language in the list/);
    assert.match(text, /commits to less common languages or to no language at all/);
    for (const kind of ["pull requests", "issues", "reviews", "private work"]) assert.ok(text.includes(kind), `the hint names ${kind}`);
    assert.doesNotMatch(text, /\d/, "no number in it, so it fits any data");
  });

  it("is the same text whatever the data is", () => {
    assert.equal(otherActivityHint(), otherActivityHint());
  });
});

describe("hasNamedLanguage", () => {
  const usage = (name: string, commits: number, other = false): LanguageUsage => ({ name, color: "#112233", commits, days: {}, other });

  it("is true when at least one real language has commits", () => {
    assert.equal(hasNamedLanguage([usage("A", 3), usage("Other activity", 9, true)]), true);
  });

  it("is false for a list with only the other activity, for a language without commits, and for an empty list", () => {
    assert.equal(hasNamedLanguage([usage("Other activity", 9, true)]), false);
    assert.equal(hasNamedLanguage([usage("A", 0), usage("Other activity", 9, true)]), false);
    assert.equal(hasNamedLanguage([]), false);
  });

  it("has a note that names no number and no language", () => {
    assert.match(NO_LANGUAGE_NOTE, /^No commits with language data/);
    assert.doesNotMatch(NO_LANGUAGE_NOTE, /\d/);
  });
});

describe("barShares", () => {
  const usage = (commits: number, other = false): LanguageUsage => ({ name: "X", color: "#112233", commits, days: {}, other });

  it("gives every row its part of the total of the list, so the bars add up to the whole track", () => {
    const shares = barShares([usage(50), usage(25), usage(25, true)]);
    assert.deepEqual(shares, [0.5, 0.25, 0.25]);
    assert.equal(shares.reduce((a, b) => a + b, 0), 1);
  });

  it("is a share of the total, not of the biggest row: a row that is the biggest does not get a full bar", () => {
    const [big] = barShares([usage(60), usage(40)]);
    assert.equal(big, 0.6);
  });

  it("keeps a tiny row visible with the smallest share, and a row without commits at nothing", () => {
    const shares = barShares([usage(1000), usage(1), usage(0)]);
    assert.equal(shares[1], MIN_BAR_SHARE);
    assert.equal(shares[2], 0);
  });

  it("does not divide by zero for an empty list or a list without commits", () => {
    assert.deepEqual(barShares([]), []);
    assert.deepEqual(barShares([usage(0)]), [0]);
  });
});
