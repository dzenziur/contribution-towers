import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  activeFolds,
  clearPins,
  foldAction,
  isSelected,
  moveCursor,
  NO_SELECTION,
  periodCells,
  pinDay,
  pinPeriod,
  viewOf,
  type Period,
  type Selection,
} from "../src/render/selection.ts";

// Ten days: 2026-05-01 ... 2026-05-10, index 0 ... 9.
const cells = Array.from({ length: 10 }, (_, i) => ({ date: `2026-05-${String(i + 1).padStart(2, "0")}` }));

const run: Period = { name: "Longest run", label: "May 3 → May 5", from: "2026-05-03", to: "2026-05-05", kind: "run" };
const other: Period = { name: "Current run", label: "May 9", from: "2026-05-09", to: "2026-05-09", kind: "run" };
const busiest: Period = { name: "Busiest day", label: "May 7", from: "2026-05-07", to: "2026-05-07", kind: "day" };
const outside: Period = { name: "Longest run", label: "Jan 1", from: "2025-01-01", to: "2025-01-03", kind: "run" };

const withSel = (change: Partial<Selection>): Selection => ({ ...NO_SELECTION, ...change });

describe("periodCells", () => {
  it("finds the days inside a period, both ends included", () => {
    assert.deepEqual(periodCells(cells, run), [2, 3, 4]);
  });
  it("finds nothing for a period outside the calendar", () => {
    assert.deepEqual(periodCells(cells, outside), []);
  });
});

describe("pinDay", () => {
  it("keeps a clicked day", () => {
    assert.equal(pinDay(NO_SELECTION, 3).pinned, 3);
  });
  it("clears the pin when the same day is clicked again", () => {
    assert.equal(pinDay(withSel({ pinned: 3 }), 3).pinned, null);
  });
  it("moves the pin to another day", () => {
    assert.equal(pinDay(withSel({ pinned: 3 }), 5).pinned, 5);
  });
  it("clears the pin on a click on the floor", () => {
    assert.equal(pinDay(withSel({ pinned: 3 }), null).pinned, null);
  });
  it("drops a pinned run, so only one thing is selected", () => {
    assert.equal(pinDay(withSel({ pinnedPeriod: run }), 3).pinnedPeriod, null);
  });
  it("does not change the input", () => {
    const before = withSel({ pinned: 3 });
    pinDay(before, 5);
    assert.equal(before.pinned, 3);
  });
});

describe("pinPeriod", () => {
  it("pins a run and clears a pinned day", () => {
    const next = pinPeriod(withSel({ pinned: 1 }), cells, run);
    assert.equal(next.pinnedPeriod, run);
    assert.equal(next.pinned, null);
  });
  it("clears the run when its card is clicked again", () => {
    assert.equal(pinPeriod(withSel({ pinnedPeriod: run }), cells, run).pinnedPeriod, null);
  });
  it("replaces one run with another", () => {
    assert.equal(pinPeriod(withSel({ pinnedPeriod: run }), cells, other).pinnedPeriod, other);
  });
  it("pins the day of the busiest-day card, like a click on that tower", () => {
    const next = pinPeriod(withSel({ pinnedPeriod: run }), cells, busiest);
    assert.equal(next.pinned, 6);
    assert.equal(next.pinnedPeriod, null);
  });
  it("does nothing for a period outside the calendar", () => {
    const before = withSel({ pinned: 2 });
    assert.equal(pinPeriod(before, cells, outside), before);
  });
});

describe("isSelected", () => {
  it("is true for the card of the pinned day", () => {
    assert.equal(isSelected(withSel({ pinned: 6 }), cells, busiest), true);
    assert.equal(isSelected(withSel({ pinned: 5 }), cells, busiest), false);
  });
  it("is true for the pinned run only", () => {
    assert.equal(isSelected(withSel({ pinnedPeriod: run }), cells, run), true);
    assert.equal(isSelected(withSel({ pinnedPeriod: run }), cells, other), false);
  });
});

describe("clearPins", () => {
  it("clears the day and the run but keeps the pointer and the keyboard", () => {
    const next = clearPins(withSel({ pinned: 1, pinnedPeriod: run, hovered: 2, cursor: 3 }));
    assert.deepEqual(next, withSel({ hovered: 2, cursor: 3 }));
  });
});

describe("moveCursor", () => {
  it("moves a day with left and right and a week with up and down", () => {
    assert.equal(moveCursor(10, "ArrowLeft", 100), 9);
    assert.equal(moveCursor(10, "ArrowRight", 100), 11);
    assert.equal(moveCursor(10, "ArrowUp", 100), 3);
    assert.equal(moveCursor(10, "ArrowDown", 100), 17);
  });
  it("stops at the first and the last day", () => {
    assert.equal(moveCursor(2, "ArrowUp", 100), 0);
    assert.equal(moveCursor(98, "ArrowDown", 100), 99);
    assert.equal(moveCursor(0, "ArrowLeft", 100), 0);
    assert.equal(moveCursor(99, "ArrowRight", 100), 99);
  });
  it("jumps to the ends with Home and End", () => {
    assert.equal(moveCursor(50, "Home", 100), 0);
    assert.equal(moveCursor(50, "End", 100), 99);
  });
  it("starts from the last day when there is no cursor yet", () => {
    assert.equal(moveCursor(null, "ArrowLeft", 100), 98);
  });
  it("ignores other keys and an empty calendar", () => {
    assert.equal(moveCursor(5, "a", 100), undefined);
    assert.equal(moveCursor(5, "ArrowLeft", 0), undefined);
    assert.equal(moveCursor(null, "End", 0), undefined);
  });
});

describe("viewOf", () => {
  it("shows nothing for no selection", () => {
    assert.deepEqual(viewOf(NO_SELECTION, cells), { hover: [], pin: [], dimmed: false, card: { kind: "none" } });
  });

  it("outlines the hovered day and fades the rest", () => {
    const view = viewOf(withSel({ hovered: 4 }), cells);
    assert.deepEqual(view.hover, [4]);
    assert.equal(view.dimmed, true);
    assert.deepEqual(view.card, { kind: "day", index: 4, pinned: false });
  });

  it("treats the keyboard cursor like the pointer", () => {
    assert.deepEqual(viewOf(withSel({ cursor: 2 }), cells).card, { kind: "day", index: 2, pinned: false });
  });

  it("prefers the pointer over the cursor", () => {
    assert.deepEqual(viewOf(withSel({ hovered: 4, cursor: 2 }), cells).hover, [4]);
  });

  it("keeps the pinned day and its card when the pointer leaves", () => {
    const view = viewOf(withSel({ pinned: 6 }), cells);
    assert.deepEqual(view.pin, [6]);
    assert.deepEqual(view.hover, []);
    assert.equal(view.dimmed, true);
    assert.deepEqual(view.card, { kind: "day", index: 6, pinned: true });
  });

  it("shows the hovered day's card over the pinned one, and does not draw the pinned day twice", () => {
    const view = viewOf(withSel({ pinned: 6, hovered: 2 }), cells);
    assert.deepEqual(view.card, { kind: "day", index: 2, pinned: false });
    assert.deepEqual(view.hover, [2]);
    assert.deepEqual(viewOf(withSel({ pinned: 6, hovered: 6 }), cells).hover, []);
    assert.deepEqual(viewOf(withSel({ pinned: 6, hovered: 6 }), cells).card, { kind: "day", index: 6, pinned: true });
  });

  it("highlights the days of a hovered card and shows a period card", () => {
    const view = viewOf(withSel({ hoveredPeriod: run }), cells);
    assert.deepEqual(view.hover, [2, 3, 4]);
    assert.deepEqual(view.card, { kind: "period", period: run, cells: [2, 3, 4], pinned: false });
  });

  it("shows a pinned run as selected", () => {
    const view = viewOf(withSel({ pinnedPeriod: run }), cells);
    assert.deepEqual(view.pin, [2, 3, 4]);
    assert.deepEqual(view.card, { kind: "period", period: run, cells: [2, 3, 4], pinned: true });
  });

  it("shows the selection, not a preview, when the pointer is on the selected card", () => {
    const view = viewOf(withSel({ pinnedPeriod: run, hoveredPeriod: run }), cells);
    assert.deepEqual(view.hover, []);
    assert.equal(view.card.kind === "period" && view.card.pinned, true);
  });

  it("previews another card on top of a pinned run", () => {
    const view = viewOf(withSel({ pinnedPeriod: run, hoveredPeriod: other }), cells);
    assert.deepEqual(view.hover, [8]);
    assert.deepEqual(view.pin, [2, 3, 4]);
    assert.deepEqual(view.card, { kind: "period", period: other, cells: [8], pinned: false });
  });

  it("ignores a hovered card whose days are outside the calendar", () => {
    const view = viewOf(withSel({ hoveredPeriod: outside }), cells);
    assert.deepEqual(view, { hover: [], pin: [], dimmed: false, card: { kind: "none" } });
  });

  it("treats the busiest-day card as selected when its day is pinned", () => {
    const view = viewOf(withSel({ pinned: 6, hoveredPeriod: busiest }), cells);
    assert.deepEqual(view.card, { kind: "day", index: 6, pinned: true });
  });
});

describe("activeFolds", () => {
  const periodsList = [run, other, busiest];

  it("has nothing active without a selection", () => {
    assert.deepEqual(activeFolds(NO_SELECTION, cells, periodsList, false), { contributions: false, runs: false, languages: false });
  });
  it("marks the contributions group while the busiest day is the pinned day", () => {
    assert.equal(activeFolds(withSel({ pinned: 6 }), cells, periodsList, false).contributions, true);
    assert.equal(activeFolds(withSel({ pinned: 5 }), cells, periodsList, false).contributions, false);
  });
  it("marks the runs group while a run is pinned, but not for a pinned day", () => {
    assert.equal(activeFolds(withSel({ pinnedPeriod: run }), cells, periodsList, false).runs, true);
    assert.equal(activeFolds(withSel({ pinned: 2 }), cells, periodsList, false).runs, false);
  });
  it("marks the languages group while a language is selected", () => {
    assert.equal(activeFolds(NO_SELECTION, cells, periodsList, true).languages, true);
  });
  it("does not mark the contributions group when there is no busiest day", () => {
    assert.equal(activeFolds(withSel({ pinned: 6 }), cells, [run], false).contributions, false);
  });
});

describe("foldAction", () => {
  it("opens a group when something in it becomes selected", () => {
    assert.equal(foldAction(false, true), "open");
  });
  it("folds it again when the selection is cleared", () => {
    assert.equal(foldAction(true, false), "close");
  });
  it("leaves it alone when nothing changed, so a group opened by hand stays as it is", () => {
    assert.equal(foldAction(false, false), null);
    assert.equal(foldAction(true, true), null);
  });
});
