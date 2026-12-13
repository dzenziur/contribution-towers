import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addDays } from "../src/core/dates.ts";
import type { DayCount } from "../src/core/data.ts";
import { escapeXml } from "../src/render/escape.ts";
import { heatColor, hsvToRgb, parseHex, shade, toHex } from "../src/render/color.ts";
import { boxHeight, buildScene, TOWER_MAX_HEIGHT, TOWER_MIN_PEAK, DEFAULT_VIEW, layoutCells, PAGE_PADDING, PAGE_VIEW, PORTRAIT_MAX_WIDTH, PORTRAIT_PADDING, PORTRAIT_VIEW, weekdayOf } from "../src/render/scene.ts";

function consecutive(start: string, counts: number[]): DayCount[] {
  return counts.map((count, i) => ({ date: addDays(start, i), count }));
}

describe("color", () => {
  it("converts HSV primaries", () => {
    assert.deepEqual(hsvToRgb(0, 1, 1), [255, 0, 0]);
    assert.deepEqual(hsvToRgb(1 / 3, 1, 1), [0, 255, 0]);
    assert.deepEqual(hsvToRgb(2 / 3, 1, 1), [0, 0, 255]);
  });

  it("goes from green for one contribution to red for the peak", () => {
    const [r1, g1] = heatColor(1, 100);
    const [r2, g2] = heatColor(100, 100);
    assert.ok(g1 > r1, "a quiet day is greener than red");
    assert.ok(r2 > g2, "the busiest day is redder than green");
  });

  it("does not divide by a zero peak or overshoot above it", () => {
    assert.deepEqual(heatColor(5, 0), heatColor(0, 10));
    assert.deepEqual(heatColor(500, 100), heatColor(100, 100));
  });

  it("shades inside 0..255 and round-trips hex", () => {
    assert.deepEqual(shade([200, 100, 0], 2), [255, 200, 0]);
    assert.deepEqual(shade([200, 100, 0], -1), [0, 0, 0]);
    assert.equal(toHex([1, 171, 255]), "#01abff");
    assert.deepEqual(parseHex("#01abff"), [1, 171, 255]);
  });
});

describe("layoutCells", () => {
  it("puts 2026-12-10 (a Thursday) in row 4", () => {
    assert.equal(weekdayOf("2026-12-10"), 4);
    assert.equal(weekdayOf("2026-12-13"), 0); // Sunday
    assert.equal(weekdayOf("1970-01-01"), 4);
  });

  it("starts a new column on every Sunday", () => {
    // 2026-12-10 is a Thursday: Thu..Sat are week 0, the next Sunday starts week 1.
    const cells = layoutCells(consecutive("2026-12-10", [1, 1, 1, 1, 1]));
    assert.deepEqual(cells.map((c) => [c.week, c.weekday]), [[0, 4], [0, 5], [0, 6], [1, 0], [1, 1]]);
  });

  it("returns nothing for no days and sorts unsorted input", () => {
    assert.deepEqual(layoutCells([]), []);
    const cells = layoutCells(consecutive("2026-12-10", [1, 2]).reverse());
    assert.deepEqual(cells.map((c) => c.date), ["2026-12-10", "2026-12-11"]);
  });
});

describe("buildScene", () => {
  const cells = layoutCells(consecutive("2026-06-01", [3, 0, 5, 1, 1, 1, 2, 4, 0, 1]));
  const color = (): [number, number, number] => [100, 200, 50];

  it("makes one box per cell, each with some visible faces", () => {
    const scene = buildScene(cells, DEFAULT_VIEW, color);
    assert.equal(scene.boxes.length, cells.length);
    assert.deepEqual([...new Set(scene.boxes.map((b) => b.index))].sort((a, b) => a - b), cells.map((_, i) => i));
    for (const box of scene.boxes) {
      assert.ok(box.faces.length >= 2 && box.faces.length <= 3, "a box shows its top and one or two sides");
      assert.equal(box.faces[0]?.kind, 0, "the top is always visible from above");
    }
  });

  it("draws back to front: boxes farther from the viewer come first", () => {
    const view = { ...DEFAULT_VIEW, yaw: 0 };
    const scene = buildScene(cells, view, color);
    const rows = scene.boxes.map((b) => cells[b.index]!.weekday);
    for (let i = 1; i < rows.length; i++) {
      assert.ok(rows[i]! >= rows[i - 1]!, "with yaw 0 a higher row is closer and drawn later");
    }
  });

  it("shades faces and keeps colors valid", () => {
    const scene = buildScene(cells, DEFAULT_VIEW, color);
    for (const box of scene.boxes) {
      for (const face of box.faces) assert.match(face.fill, /^#[0-9a-f]{6}$/);
    }
    const top = scene.boxes[0]!.faces[0]!;
    assert.ok(top.light > 0.5 && top.light < 1.5);
  });

  it("puts a label at the first of each month and keeps everything inside the bounds", () => {
    const june = layoutCells(consecutive("2026-05-30", [1, 1, 1, 1]));
    const scene = buildScene(june, DEFAULT_VIEW, color);
    assert.deepEqual(scene.labels.map((l) => l.text), ["Jun"]);
    const { minX, maxX, minY, maxY } = scene.bounds;
    for (const p of scene.plate.split(" ")) {
      const [x, y] = p.split(",").map(Number);
      assert.ok(x! >= minX - 0.1 && x! <= maxX + 0.1 && y! >= minY - 0.1 && y! <= maxY + 0.1);
    }
  });

  it("labels the first and the last row, Sunday and Saturday, at the start of the first week", () => {
    const scene = buildScene(cells, DEFAULT_VIEW, color);
    assert.deepEqual(scene.weekdayLabels.map((l) => l.text), ["Sun", "Sat"]);
    const { minX, maxX, minY, maxY } = scene.bounds;
    for (const l of scene.weekdayLabels) {
      assert.ok(l.x >= minX && l.x <= maxX && l.y >= minY && l.y <= maxY, "inside the bounds, so the picture fits them");
    }
  });

  it("copes with no cells", () => {
    const scene = buildScene([], DEFAULT_VIEW, color);
    assert.deepEqual(scene.boxes, []);
    assert.deepEqual(scene.weekdayLabels, []);
    assert.ok(Number.isFinite(scene.bounds.minX));
  });
});

describe("escapeXml", () => {
  it("escapes markup characters", () => {
    assert.equal(escapeXml(`<a href="x">&'</a>`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;");
  });
});

describe("labels", () => {
  it("leaves the month and weekday names out on request", () => {
    const cells = layoutCells(consecutive("2026-05-28", Array.from({ length: 40 }, () => 1)));
    const grey = (): [number, number, number] => [200, 200, 200];
    const withNames = buildScene(cells, DEFAULT_VIEW, grey);
    const without = buildScene(cells, { ...DEFAULT_VIEW, labels: false }, grey);
    assert.ok(withNames.labels.length > 0 && withNames.weekdayLabels.length > 0);
    assert.equal(without.labels.length, 0);
    assert.equal(without.weekdayLabels.length, 0);
  });
});

describe("gap", () => {
  it("makes the boxes bigger when it is smaller, and changes nothing when left out", () => {
    const cells = layoutCells(consecutive("2026-06-01", Array.from({ length: 28 }, () => 1)));
    const grey = (): [number, number, number] => [200, 200, 200];
    const area = (view: typeof DEFAULT_VIEW): number => {
      const top = buildScene(cells, view, grey).boxes[0]!.faces.find((f) => f.kind === 0)!;
      const p = top.points.split(" ").map((pt) => pt.split(",").map(Number) as [number, number]);
      return Math.abs(p.reduce((sum, [x, y], k) => sum + x * p[(k + 1) % p.length]![1] - p[(k + 1) % p.length]![0] * y, 0)) / 2;
    };
    assert.equal(area({ ...DEFAULT_VIEW, gap: 0.12 }), area(DEFAULT_VIEW));
    assert.ok(area({ ...DEFAULT_VIEW, gap: 0.04 }) > area(DEFAULT_VIEW));
  });
});

describe("the upright view", () => {
  const year = layoutCells(consecutive("2025-12-07", Array.from({ length: 366 }, () => 1)));
  const shape = (view: typeof PAGE_VIEW, padding: typeof PAGE_PADDING): number => {
    const { minX, minY, maxX, maxY } = buildScene(year, view, () => [0, 0, 0]).bounds;
    return (maxX - minX + 2 * padding.sides) / (maxY - minY + padding.top + padding.bottom);
  };

  it("is taller than wide for a year of days, so it fills an upright screen; the page view is wider than tall", () => {
    assert.ok(shape(PORTRAIT_VIEW, PORTRAIT_PADDING) < 1, "upright: taller than wide");
    assert.ok(shape(PAGE_VIEW, PAGE_PADDING) > 1.2, "page view: wider than tall");
  });

  it("keeps the same days and the same look apart from the angle", () => {
    assert.equal(buildScene(year, PORTRAIT_VIEW, () => [0, 0, 0]).boxes.length, year.length);
    assert.deepEqual({ ...PORTRAIT_VIEW, yaw: PAGE_VIEW.yaw }, PAGE_VIEW);
  });

  it("switches at a width that suits the layout rules", () => {
    assert.ok(PORTRAIT_MAX_WIDTH >= 600 && PORTRAIT_MAX_WIDTH <= 1100);
  });
});

describe("boxHeight", () => {
  it("keeps an empty day a thin tile and a day with one contribution a visible tower", () => {
    assert.equal(boxHeight(0, 56), 0.08);
    assert.ok(boxHeight(1, 56) > 0.08 && boxHeight(1, 56) < 0.5);
  });

  it("lets the busiest day of the year reach the maximum and no day pass it", () => {
    assert.equal(boxHeight(56, 56), TOWER_MAX_HEIGHT);
    for (const c of [57, 100, 1000, 100000]) assert.ok(boxHeight(c, 56) <= TOWER_MAX_HEIGHT, `${c}: ${boxHeight(c, 56)}`);
    assert.equal(boxHeight(100000, 100000), TOWER_MAX_HEIGHT);
  });

  it("is in proportion: half the contributions is half the height, a quarter is a quarter", () => {
    assert.equal(boxHeight(28, 56), boxHeight(56, 56) / 2);
    assert.equal(boxHeight(14, 56), boxHeight(56, 56) / 4);
    assert.ok(Math.abs(boxHeight(37, 56) / boxHeight(56, 56) - 37 / 56) < 1e-9);
  });

  it("makes a busier day always taller than a quieter one (up to a peak of 56; in a much busier year the first few contributions share the minimum height)", () => {
    for (const peak of [3, 18, 56]) {
      let previous = boxHeight(0, peak);
      for (let c = 1; c <= peak; c++) {
        const h = boxHeight(c, peak);
        assert.ok(h > previous, `peak ${peak}: ${c} is taller than ${c - 1}`);
        previous = h;
      }
    }
  });

  it("does not stretch a calm year: below the floor the peak is taken as the floor", () => {
    assert.equal(boxHeight(3, 3), boxHeight(3, TOWER_MIN_PEAK));
    assert.ok(boxHeight(3, 3) < TOWER_MAX_HEIGHT / 4, "a day with 3 contributions in a calm year stays a low tower");
  });
});

describe("buildScene tower heights", () => {
  /** How far the top face of the first day's tower rises above its own foot, in screen units: the tower's height as drawn. */
  const heightOfFirst = (counts: number[]): number => {
    const days: DayCount[] = counts.map((count, i) => ({ date: addDays("2026-01-04", i), count }));
    const cells = layoutCells(days);
    const flat = buildScene(cells.map((c) => ({ ...c, count: 0 })), PAGE_VIEW, () => [200, 200, 200]);
    const scene = buildScene(cells, PAGE_VIEW, () => [200, 200, 200]);
    const topY = (s: typeof scene): number => {
      const face = s.boxes.find((b) => b.index === 0)!.faces.find((f) => f.kind === 0)!;
      return Math.min(...face.points.split(" ").map((p) => Number(p.split(",")[1])));
    };
    return topY(flat) - topY(scene);
  };

  it("draws the busiest day of any year at the same height, however many contributions it has", () => {
    assert.ok(Math.abs(heightOfFirst([56]) - heightOfFirst([5000])) < 0.01);
  });

  it("draws a day lower when its year has a busier day", () => {
    assert.ok(heightOfFirst([30, 90]) < heightOfFirst([30]), "30 is the peak alone, but only a third of the peak next to 90");
  });
});
