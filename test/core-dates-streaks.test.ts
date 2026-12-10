import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { DayCount } from "../src/core/data.ts";
import { addDays, dayNumber, formatDate, formatDateRange } from "../src/core/dates.ts";
import { streaks } from "../src/core/streaks.ts";

/** Consecutive days starting at `start`, one per count. */
function run(start: string, counts: number[]): DayCount[] {
  return counts.map((count, i) => ({ date: addDays(start, i), count }));
}

describe("dates", () => {
  it("numbers neighbouring days one apart, also across month and year ends and leap days", () => {
    assert.equal(dayNumber("2026-01-01") - dayNumber("2025-12-31"), 1);
    assert.equal(dayNumber("2024-03-01") - dayNumber("2024-02-29"), 1);
    assert.equal(dayNumber("2025-03-01") - dayNumber("2025-02-28"), 1);
  });

  it("adds and subtracts days", () => {
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.equal(addDays("2024-03-01", -1), "2024-02-29");
    assert.equal(addDays("2026-06-15", 0), "2026-06-15");
  });
});

describe("streaks", () => {
  it("returns zeros for no days", () => {
    const s = streaks([], "2026-06-10");
    assert.deepEqual(s.current, { length: 0, start: null, end: null });
    assert.deepEqual(s.longest, { length: 0, start: null, end: null });
  });

  it("finds the longest run and the current run", () => {
    // 06-01..06-03 active (3), 06-04 empty, 06-05..06-10 active (6, ends today)
    const days = run("2026-06-01", [1, 2, 1, 0, 3, 1, 1, 1, 1, 1]);
    const s = streaks(days, "2026-06-10");
    assert.deepEqual(s.longest, { length: 6, start: "2026-06-05", end: "2026-06-10" });
    assert.deepEqual(s.current, { length: 6, start: "2026-06-05", end: "2026-06-10" });
  });

  it("does not break the current streak when today has nothing yet", () => {
    const days = run("2026-06-01", [1, 1, 1, 0]);
    const s = streaks(days, "2026-06-04");
    assert.deepEqual(s.current, { length: 3, start: "2026-06-01", end: "2026-06-03" });
  });

  it("ends the current streak when yesterday and today are both empty", () => {
    const days = run("2026-06-01", [1, 1, 0, 0]);
    const s = streaks(days, "2026-06-04");
    assert.equal(s.current.length, 0);
    assert.equal(s.longest.length, 2);
  });

  it("treats a date missing from the list as a day without contributions", () => {
    const days = [{ date: "2026-06-01", count: 1 }, { date: "2026-06-03", count: 1 }];
    assert.equal(streaks(days, "2026-06-03").longest.length, 1);
  });

  it("counts a one-day streak", () => {
    const s = streaks([{ date: "2026-06-10", count: 4 }], "2026-06-10");
    assert.deepEqual(s.current, { length: 1, start: "2026-06-10", end: "2026-06-10" });
  });

  it("reports the earlier run when two runs are equally long", () => {
    const days = run("2026-06-01", [1, 1, 0, 1, 1]);
    assert.equal(streaks(days, "2026-06-05").longest.start, "2026-06-01");
  });

  it("works across a year boundary and with unsorted input", () => {
    const days = run("2025-12-30", [1, 1, 1, 1]).reverse();
    const s = streaks(days, "2026-01-02");
    assert.deepEqual(s.longest, { length: 4, start: "2025-12-30", end: "2026-01-02" });
    assert.equal(s.current.length, 4);
  });

  it("gives a stale data set no current streak", () => {
    const days = run("2026-01-01", [1, 1, 1]);
    assert.equal(streaks(days, "2026-06-10").current.length, 0);
  });
});

describe("date formatting", () => {
  it("leaves the year out only inside the current year", () => {
    assert.equal(formatDate("2026-05-09", false), "May 9");
    assert.equal(formatDate("2026-05-09", true), "May 9, 2026");
    assert.equal(formatDateRange("2026-05-09", "2026-05-21", 2026), "May 9 → May 21");
    assert.equal(formatDateRange("2025-12-30", "2026-01-02", 2026), "Dec 30, 2025 → Jan 2, 2026");
  });

  it("shows a single day once", () => {
    assert.equal(formatDateRange("2026-05-09", "2026-05-09", 2026), "May 9");
  });
});
