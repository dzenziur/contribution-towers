import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addDays } from "../src/core/dates.ts";
import { daysInRange } from "../src/core/stats.ts";
import { statGroups } from "../src/core/summary.ts";
import { sampleData } from "./fixtures.ts";

describe("statGroups", () => {
  const data = sampleData();
  const groups = statGroups(data, daysInRange(data.days, data.activityRange.from, data.activityRange.to));

  it("has the contributions and the runs, in that order", () => {
    assert.deepEqual(groups.map((g) => g.id), ["contributions", "runs"]);
    assert.deepEqual(groups[0]!.items.map((i) => i.name), ["Total", "Busiest day", "Active days"]);
    assert.deepEqual(groups[1]!.items.map((i) => i.name), ["Longest run", "Current run"]);
  });

  it("takes the total from the data and gives a date range under it", () => {
    const total = groups[0]!.items[0]!;
    assert.equal(total.value, String(data.recent.total));
    assert.match(total.sub, /→/);
  });

  it("names the first and the last day that are really in the calendar, not the dates asked for", () => {
    // GitHub's calendar can start a day after the requested start: the label must not claim that day.
    const data = sampleData();
    const subOf = (days: typeof data.days): string => statGroups(data, daysInRange(days, data.activityRange.from, data.activityRange.to))[0]!.items[0]!.sub;
    const [start, end] = subOf(data.days).split(" → ");
    const [shortStart, shortEnd] = subOf(data.days.slice(1)).split(" → ");
    assert.notEqual(shortStart, start, "the label starts a day later when the first day is not in the data");
    assert.equal(shortEnd, end, "the end is unchanged");
  });

  it("falls back to the requested range when there are no days at all", () => {
    const empty = sampleData();
    const sub = statGroups(empty, [])[0]!.items[0]!.sub;
    assert.match(sub, /→/);
  });

  it("uses a singular unit for a run of one day and a plural otherwise", () => {
    for (const item of groups[1]!.items) {
      assert.equal(item.unit, item.value === "1" ? "day" : "days");
    }
  });

  it("gives the days to highlight for the busiest day and the runs, but not for the total", () => {
    const [total, busiest] = groups[0]!.items;
    assert.equal(total!.range, undefined);
    assert.equal(busiest!.range?.from, busiest!.range?.to);
    assert.equal(busiest!.range?.kind, "day");
    for (const run of groups[1]!.items) {
      if (run.value !== "0") assert.ok(run.range !== undefined && run.range.from <= run.range.to);
    }
  });

  it("says 'none yet' instead of a date for an account without days", () => {
    const empty = sampleData({ days: [] });
    const g = statGroups(empty, []);
    assert.equal(g[0]!.items[1]!.value, "0");
    assert.equal(g[0]!.items[1]!.sub, "none yet");
    assert.equal(g[1]!.items[0]!.sub, "none yet");
  });
});

describe("the runs cover the calendar's months only", () => {
  const base = sampleData();
  const from = base.activityRange.from;
  const older = Array.from({ length: 400 }, (_, i) => ({ date: addDays(from, i - 401), count: 2 })); // 400 days ending before the window
  const data = sampleData({ days: [...older, ...base.days] });
  const range = daysInRange(data.days, data.activityRange.from, data.activityRange.to);
  const [, runs] = statGroups(data, range);
  const [, baseRuns] = statGroups(base, daysInRange(base.days, base.activityRange.from, base.activityRange.to));

  it("ignores a longer run from before the window, so the numbers match the year shown", () => {
    assert.equal(runs!.items[0]!.value, baseRuns!.items[0]!.value);
    assert.equal(runs!.items[0]!.sub, baseRuns!.items[0]!.sub);
  });

  it("always gives the days to highlight for a run that exists, and they lie inside the window", () => {
    for (const run of runs!.items) {
      if (run.value === "0") continue;
      assert.ok(run.range !== undefined);
      assert.ok(run.range.from >= from && run.range.to <= data.activityRange.to);
    }
  });
});
