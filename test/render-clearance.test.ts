import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addDays } from "../src/core/dates.ts";
import type { DayCount } from "../src/core/data.ts";
import { fitMaxHeight, MIN_FIT_HEIGHT, TOP_ROOM_CELLS } from "../src/render/clearance.ts";
import { buildScene, layoutCells, PAGE_VIEW, TOWER_MAX_HEIGHT } from "../src/render/scene.ts";

const START = "2026-01-04"; // a Sunday, so day i sits in week floor(i / 7)
const grey = (): [number, number, number] => [200, 200, 200];

/** A year of days with 1 contribution on every day, and the given days with their own counts. */
function year(special: Record<number, number>): DayCount[] {
  return Array.from({ length: 365 }, (_, i) => ({ date: addDays(START, i), count: special[i] ?? 1 }));
}

describe("fitMaxHeight", () => {
  const rise = Math.cos(PAGE_VIEW.elev) * PAGE_VIEW.scale;

  it("leaves the maximum alone when nothing is in the way", () => {
    const cells = layoutCells(year({ 364: 56 }));
    const scene = buildScene(cells, PAGE_VIEW, grey);
    assert.equal(fitMaxHeight(scene, cells, PAGE_VIEW, [], 4), TOWER_MAX_HEIGHT);
  });

  it("lowers the maximum so that the busiest day at the start of the year keeps within the room above the calendar", () => {
    const cells = layoutCells(year({ 0: 56 }));
    const scene = buildScene(cells, PAGE_VIEW, grey);
    const fitted = fitMaxHeight(scene, cells, PAGE_VIEW, [], 0);
    assert.ok(fitted < TOWER_MAX_HEIGHT && fitted >= MIN_FIT_HEIGHT, `${fitted}`);
    const first = scene.boxes.find((b) => b.index === 0)!;
    const farthest = Math.min(...scene.boxes.map((b) => b.foot));
    // The tower of the first day, at the fitted height, reaches no higher than the room above the calendar.
    assert.ok(first.foot - fitted * rise >= farthest - TOP_ROOM_CELLS * rise - 1e-6);
  });

  it("keeps every tower below a card it stands under, with the margin", () => {
    const cells = layoutCells(year({ 300: 56, 301: 28 }));
    const scene = buildScene(cells, PAGE_VIEW, grey);
    const tall = scene.boxes.find((b) => b.index === 300)!;
    // A card hanging 80 units above the foot of the tall tower and wide enough to cover it.
    const card = { left: tall.left - 5, right: tall.right + 5, top: tall.foot - 200, bottom: tall.foot - 80 };
    const margin = 6;
    const fitted = fitMaxHeight(scene, cells, PAGE_VIEW, [card], margin);
    assert.ok(fitted < TOWER_MAX_HEIGHT);
    const refit = buildScene(cells, PAGE_VIEW, grey, fitted);
    for (const box of refit.boxes) {
      const count = cells[box.index]?.count ?? 0;
      if (count === 0 || box.right <= card.left - margin || box.left >= card.right + margin || box.foot <= card.bottom) continue;
      const h = Math.max(0.2, fitted * Math.min(1, count / 56));
      if ((box.foot - card.bottom - margin) / rise < 0.2) continue; // at the very edge of the card: not fixable by lowering
      assert.ok(box.foot - h * rise >= card.bottom + margin - 1e-6, `day ${box.index}: top ${box.foot - h * rise} vs card ${card.bottom}`);
    }
  });

  it("keeps the towers in proportion: only the maximum changes", () => {
    const cells = layoutCells(year({ 300: 56, 301: 28 }));
    const scene = buildScene(cells, PAGE_VIEW, grey);
    const tall = scene.boxes.find((b) => b.index === 300)!;
    const card = { left: tall.left - 5, right: tall.right + 5, top: tall.foot - 200, bottom: tall.foot - 80 };
    const fitted = fitMaxHeight(scene, cells, PAGE_VIEW, [card], 6);
    const refit = buildScene(cells, PAGE_VIEW, grey, fitted);
    const height = (i: number): number => (refit.boxes.find((b) => b.index === i)!.foot - Math.min(...refit.boxes.find((b) => b.index === i)!.faces[0]!.points.split(" ").map((p) => Number(p.split(",")[1])))) ;
    assert.ok(Math.abs(height(301) / height(300) - 0.5) < 0.05, "28 stays about half of 56");
  });

  it("ignores a card that a tower already stands inside, and never goes below the minimum", () => {
    const cells = layoutCells(year({ 300: 56 }));
    const scene = buildScene(cells, PAGE_VIEW, grey);
    const tall = scene.boxes.find((b) => b.index === 300)!;
    const inside = { left: tall.left - 5, right: tall.right + 5, top: tall.foot - 10, bottom: tall.foot + 10 };
    assert.equal(fitMaxHeight(scene, cells, PAGE_VIEW, [inside], 0), TOWER_MAX_HEIGHT);
    const right_above = { left: tall.left - 5, right: tall.right + 5, top: tall.foot - 100, bottom: tall.foot - 20 };
    assert.equal(fitMaxHeight(scene, cells, PAGE_VIEW, [right_above], 0), MIN_FIT_HEIGHT);
  });
});
