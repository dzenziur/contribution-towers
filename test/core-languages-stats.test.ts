import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { DayCount, RepositoryActivity, YearTotals } from "../src/core/data.ts";
import { estimateLanguages, languageSlices, OTHER_COLOR, type LanguageUsage } from "../src/core/languages.ts";
import { activeDayCount, bestDay, daysInRange, peakCount, radarAxes, sumTotals } from "../src/core/stats.ts";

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

function year(y: number, values: Partial<YearTotals>): YearTotals {
  return { year: y, total: 0, commits: 0, issues: 0, pullRequests: 0, reviews: 0, repositories: 0, restricted: 0, ...values };
}

describe("sumTotals", () => {
  it("adds every field over the years", () => {
    const sum = sumTotals([year(2025, { total: 10, commits: 6, issues: 1, reviews: 2 }), year(2026, { total: 5, commits: 3, pullRequests: 4, repositories: 1, restricted: 2 })]);
    assert.deepEqual(sum, { total: 15, commits: 9, issues: 1, pullRequests: 4, reviews: 2, repositories: 1, restricted: 2 });
  });

  it("gives zeros for no years", () => {
    assert.equal(sumTotals([]).total, 0);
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

describe("radarAxes", () => {
  it("keeps the five axes in order, with real values and square-root scaling", () => {
    const axes = radarAxes({ total: 0, commits: 100, issues: 25, pullRequests: 0, reviews: 1, repositories: 4, restricted: 0 });
    assert.deepEqual(axes.map((a) => a.name), ["Commits", "Issues", "Pull requests", "Reviews", "Repositories"]);
    assert.deepEqual(axes.map((a) => a.value), [100, 25, 0, 1, 4]);
    assert.equal(axes[0]?.scaled, 1);
    assert.equal(axes[1]?.scaled, 0.5);
    assert.equal(axes[2]?.scaled, 0);
  });

  it("scales everything to zero when there is no activity, without dividing by zero", () => {
    const axes = radarAxes({ total: 0, commits: 0, issues: 0, pullRequests: 0, reviews: 0, repositories: 0, restricted: 0 });
    assert.ok(axes.every((a) => a.scaled === 0));
  });
});

describe("language colors", () => {
  it("replaces a color that is not #rrggbb, because it ends up in markup", () => {
    const repo = repository([{ name: "Odd", size: 1, color: '"><script>' }], [{ date: "2026-06-02", count: 1 }]);
    assert.equal(estimateLanguages([repo], [], RANGE)[0]?.color, OTHER_COLOR);
  });
});

describe("languageSlices", () => {
  const usage = (name: string, commits: number, other = false): LanguageUsage => ({ name, color: "#112233", commits, days: {}, other });

  it("shares add up to one, biggest first, and the rest becomes one Other slice", () => {
    const slices = languageSlices([usage("A", 1), usage("B", 6), usage("C", 2), usage("D", 1)], 2);
    assert.deepEqual(slices.map((s) => s.name), ["B", "C", "Other"]);
    assert.equal(slices.reduce((sum, s) => sum + s.share, 0).toFixed(6), "1.000000");
    assert.equal(slices[0]?.share, 0.6);
  });

  it("leaves out activity without language data and returns nothing when only that exists", () => {
    assert.deepEqual(languageSlices([usage("Other activity", 5, true)], 5), []);
    assert.equal(languageSlices([usage("A", 1), usage("Other activity", 5, true)], 5).length, 1);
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
