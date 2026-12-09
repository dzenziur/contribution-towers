import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dateOf, recentWindows, yearWindow } from "../src/github/windows.ts";

const NOW = new Date("2026-12-10T12:00:00Z");

describe("yearWindow", () => {
  it("covers a finished year from the first to the last second", () => {
    assert.deepEqual(yearWindow(2024, NOW), { from: "2024-01-01T00:00:00.000Z", to: "2024-12-31T23:59:59.000Z" });
  });

  it("ends at now for the current year", () => {
    assert.deepEqual(yearWindow(2026, NOW), { from: "2026-01-01T00:00:00.000Z", to: "2026-12-10T12:00:00.000Z" });
  });
});

describe("recentWindows", () => {
  const windows = recentWindows(NOW, 365, 4);

  it("makes the requested number of windows ending at now", () => {
    assert.equal(windows.length, 4);
    assert.equal(windows[3]?.to, NOW.toISOString());
  });

  it("leaves no gap and no overlap between neighbours", () => {
    for (let i = 1; i < windows.length; i++) {
      const gap = Date.parse(windows[i]!.from) - Date.parse(windows[i - 1]!.to);
      assert.equal(gap, 1000);
    }
  });

  it("keeps every window under 100 days, so one repository fits in 100 contribution nodes", () => {
    for (const w of windows) {
      const days = (Date.parse(w.to) - Date.parse(w.from)) / 86_400_000;
      assert.ok(days < 92, `window is ${days} days`);
    }
  });
});

describe("dateOf", () => {
  it("takes the UTC date of a timestamp", () => {
    assert.equal(dateOf("2026-03-05T23:59:59Z"), "2026-03-05");
  });
});
