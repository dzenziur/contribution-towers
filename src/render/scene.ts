// The 3D scene: every day is a box on a grid (columns are weeks, rows are weekdays), seen through an
// orthographic camera. Pure geometry that returns numbers and strings, no DOM, so the README image
// (built in Node) and the interactive page (built in the browser) draw exactly the same picture.
//
// Pipeline for one frame: rotate the grid around the vertical axis (yaw), tilt it (elevation), project to
// 2D, sort boxes back to front (painter's algorithm), hide faces that point away, shade by a fixed light.

import type { DayCount } from "../core/data.ts";
import { dayNumber } from "../core/dates.ts";
import { shade, toHex, type Rgb } from "./color.ts";

export interface Cell {
  date: string;
  count: number;
  /** Column: whole weeks since the week of the first day; weeks start on Sunday. */
  week: number;
  /** Row: 0 = Sunday ... 6 = Saturday. */
  weekday: number;
}

export interface View {
  /** Rotation around the vertical axis, radians. */
  yaw: number;
  /** Camera height above the horizon, radians (0 = side view, PI/2 = straight down). */
  elev: number;
  /** Pixels per grid cell. */
  scale: number;
  /** Empty fraction of a cell between neighbouring boxes; the default when left out. A smaller gap makes the days bigger. */
  gap?: number;
  /** Month and weekday names around the floor; true when left out. */
  labels?: boolean;
}

/** The weeks run from the upper left to the lower right. */
export const DEFAULT_VIEW: View = { yaw: 0.7, elev: 0.7, scale: 15 };

/** The view of the interactive page: turned toward the weeks and a little lower than the default, with narrower gaps and no month names. The year runs from the upper left corner to the lower right one and every day comes out as a near square. */
export const PAGE_VIEW: View = { yaw: 0.785, elev: 0.615, scale: 15, gap: 0.06, labels: false };

/** Room around the calendar in the page view, in scene units: on the sides, above it for the cards in the upper right, below it for the color key. */
export const PAGE_PADDING = { sides: 12, top: 48, bottom: 52 };

/** Screens at most this wide (phones, tablets held upright) get the upright view below. */
export const PORTRAIT_MAX_WIDTH = 820;

/** The page view turned further, so the year runs steeply and the picture is taller than it is wide: it fills an upright screen and leaves free corners for the cards. */
export const PORTRAIT_VIEW: View = { ...PAGE_VIEW, yaw: 1.35 };

/** The cards lie on the free corners, so little room is kept around the upright view. */
export const PORTRAIT_PADDING = { sides: 12, top: 12, bottom: 12 };

const GAP = 0.12; // empty fraction of a cell between boxes
const PLATE_MARGIN = 0.8; // floor margin around the grid, in cells
const GRID_ROWS = 7;
const WEEKDAY_LABELS: [number, string][] = [[0, "Sun"], [6, "Sat"]]; // the first and the last row; rows start on Sunday
const MONTH_NAMES =["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Vec3 = [number, number, number];

function unit(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Direction toward the light in view space: x right, y toward the viewer, z up. */
const LIGHT = unit([-0.45, 0.55, 0.7]);

/** Face: outward normal and four corners; a corner entry is 0 or 1 for the min or max of x, y and z. */
const FACES: { n: Vec3; v: Vec3[] }[] = [
  { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] }, // top
  { n: [1, 0, 0], v: [[1, 0, 1], [1, 1, 1], [1, 1, 0], [1, 0, 0]] },
  { n: [-1, 0, 0], v: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], v: [[0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]] },
];

/** Weekday of a "YYYY-MM-DD" date, 0 = Sunday. 1970-01-01 was a Thursday. */
export function weekdayOf(date: string): number {
  return (((dayNumber(date) + 4) % 7) + 7) % 7;
}

/** Places days on the grid. `days` must be consecutive or at least sorted; gaps stay empty cells. */
export function layoutCells(days: DayCount[]): Cell[] {
  const sorted = [...days].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const first = sorted[0];
  if (first === undefined) return [];
  const gridStart = dayNumber(first.date) - weekdayOf(first.date);
  return sorted.map((d) => ({
    date: d.date,
    count: d.count,
    week: Math.floor((dayNumber(d.date) - gridStart) / 7),
    weekday: weekdayOf(d.date),
  }));
}

/** Height, in grid cells, of the busiest day's tower of a year: the most any tower can reach. */
export const TOWER_MAX_HEIGHT = 10.9;
/** The lowest a day with contributions is drawn, so a single contribution still stands above the flat tile of an empty day. */
export const TOWER_MIN_HEIGHT = 0.2;
/** A year whose busiest day is quieter than this is drawn as if it had this peak, so a calm year does not get skyscrapers. */
export const TOWER_MIN_PEAK = 18;

/**
 * Height of a day's box in grid cells. An empty day is a thin tile.
 * The height is in proportion to the contributions, measured against the busiest day of the year: that day reaches
 * `maxHeight` (by default `TOWER_MAX_HEIGHT`; `fitMaxHeight` in clearance.ts lowers it so that no tower reaches a card) and no tower
 * is taller, and a day with half the contributions is half as tall. The same count can look different in another year (it depends on that year's peak), which
 * is the point of drawing a year to scale.
 */
export function boxHeight(count: number, peak: number, maxHeight: number = TOWER_MAX_HEIGHT): number {
  if (count <= 0) return 0.08;
  return Math.max(TOWER_MIN_HEIGHT, maxHeight * towerShare(count, peak));
}

/** The part of the maximum height a day with `count` contributions gets: 1 for the busiest day of the year (or of a calm year's floor). */
export function towerShare(count: number, peak: number): number {
  return Math.min(1, count / Math.max(peak, TOWER_MIN_PEAK));
}

export interface SceneFace {
  /** Index into the five faces: 0 is the top. */
  kind: number;
  /** SVG `points` attribute value. */
  points: string;
  /** Brightness factor from the light, so a caller can shade its own colors the same way. */
  light: number;
  /** Final fill, "#rrggbb": the cell color times `light`. */
  fill: string;
}

export interface SceneBox {
  /** Index of the cell in the input list. */
  index: number;
  faces: SceneFace[];
  /** Horizontal extent of the tower's outline, in the units of the points; it does not depend on the height. */
  left: number;
  right: number;
  /** Where the back corner of the tower's foot is on the screen (the smallest y of its base). The top of a tower of height h is h * cos(elev) * scale higher than this. */
  foot: number;
}

export interface Scene {
  /** Floor plate, SVG `points`. */
  plate: string;
  /** Month names along the long edge, at the first of each month. */
  labels: { text: string; x: number; y: number }[];
  /** "Sun" and "Sat" (the first and the last row) at the short edge where the first week starts; draw them right-aligned. */
  weekdayLabels: { text: string; x: number; y: number }[];
  /** Back to front: draw in this order. */
  boxes: SceneBox[];
  /** Bounding box of everything projected, in the same units as the points. */
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

const fix = (n: number): string => n.toFixed(1);

/** Builds one frame. `colorOf` gives the base color of a cell; shading is applied here. */
export function buildScene(cells: Cell[], view: View, colorOf: (cell: Cell, index: number) => Rgb, maxHeight: number = TOWER_MAX_HEIGHT): Scene {
  const { yaw, elev, scale } = view;
  const ca = Math.cos(yaw), sa = Math.sin(yaw), ce = Math.cos(elev), se = Math.sin(elev);
  const weeks = cells.reduce((max, c) => Math.max(max, c.week + 1), 0);
  const cx = weeks / 2;
  const cy = GRID_ROWS / 2;
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };

  const project = (x: number, y: number, z: number): [number, number] => {
    const xr = x * ca - y * sa;
    const yr = x * sa + y * ca;
    const px = xr * scale;
    const py = (yr * se - z * ce) * scale;
    bounds.minX = Math.min(bounds.minX, px);
    bounds.maxX = Math.max(bounds.maxX, px);
    bounds.minY = Math.min(bounds.minY, py);
    bounds.maxY = Math.max(bounds.maxY, py);
    return [px, py];
  };
  const pointList = (pts: [number, number][]): string => pts.map(([x, y]) => `${fix(x)},${fix(y)}`).join(" ");

  const m = PLATE_MARGIN;
  const plate = pointList(
    ([[-cx - m, -cy - m], [weeks - cx + m, -cy - m], [weeks - cx + m, GRID_ROWS - cy + m], [-cx - m, GRID_ROWS - cy + m]] as [number, number][]).map(
      ([x, y]) => project(x, y, -0.05),
    ),
  );

  const showLabels = view.labels !== false;
  const labels: Scene["labels"] = [];
  for (const cell of cells) {
    if (!showLabels || !cell.date.endsWith("-01")) continue;
    const [x, y] = project(cell.week + 0.5 - cx, GRID_ROWS - cy + 1.7, 0);
    labels.push({ text: MONTH_NAMES[Number(cell.date.slice(5, 7)) - 1] ?? "", x, y });
  }

  // Only the first and the last row: neighbouring rows are too close in this view for readable text on each.
  const weekdayLabels: Scene["weekdayLabels"] = [];
  if (showLabels && cells.length > 0) {
    for (const [row, text] of WEEKDAY_LABELS) {
      const [x, y] = project(-cx - PLATE_MARGIN - 0.4, row + 0.5 - cy, 0);
      weekdayLabels.push({ text, x, y });
    }
  }

  const a = (view.gap ?? GAP) / 2;
  const order = cells
    .map((cell, index) => ({ cell, index, depth: (cell.week + 0.5 - cx) * sa + (cell.weekday + 0.5 - cy) * ca }))
    .sort((p, q) => p.depth - q.depth); // larger depth is closer to the viewer, drawn later

  const peak = cells.reduce((m, c) => Math.max(m, c.count), 0);
  const boxes: SceneBox[] = order.map(({ cell, index }) => {
    const base = colorOf(cell, index);
    const x0 = cell.week + a - cx, x1 = cell.week + 1 - a - cx;
    const y0 = cell.weekday + a - cy, y1 = cell.weekday + 1 - a - cy;
    const h = boxHeight(cell.count, peak, maxHeight);
    const faces: SceneFace[] = [];
    FACES.forEach((f, kind) => {
      const nry = f.n[0] * sa + f.n[1] * ca; // normal after rotation, component toward the viewer
      if (nry * ce + f.n[2] * se <= 0) return; // back face
      const nrx = f.n[0] * ca - f.n[1] * sa;
      const lambert = Math.max(0, nrx * LIGHT[0] + nry * LIGHT[1] + f.n[2] * LIGHT[2]);
      const light = (0.5 + 0.5 * lambert) * 1.15;
      const pts = f.v.map(([fx, fy, fz]) => project(fx ? x1 : x0, fy ? y1 : y0, fz ? h : 0));
      faces.push({ kind, points: pointList(pts), light, fill: toHex(shade(base, light)) });
    });
    // The foot of the tower without moving the bounds: the four corners of its base, seen from the view.
    const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([bx, by]) => [(bx! * ca - by! * sa) * scale, (bx! * sa + by! * ca) * se * scale] as const);
    return { index, faces, left: Math.min(...corners.map((p) => p[0])), right: Math.max(...corners.map((p) => p[0])), foot: Math.min(...corners.map((p) => p[1])) };
  });

  if (!Number.isFinite(bounds.minX)) {
    bounds.minX = bounds.minY = bounds.maxX = bounds.maxY = 0;
  }
  return { plate, labels, weekdayLabels, boxes, bounds };
}
