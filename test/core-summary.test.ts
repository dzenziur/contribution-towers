import assert from "node:assert/strict";
import { describe, it } from "node:test";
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
