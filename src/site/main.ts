// Browser code of the interactive page: a fixed 3D contribution calendar with summary cards and a
// clickable language list. It is bundled into one script by src/build/bundle.ts.
// The geometry comes from src/render/scene.ts, the same code that draws the README image.
//
// The view does not move: no rotation, tilt or zoom, so the picture always looks the way it was designed.
// Interaction: hover a day for details; click a language to light up the days it appears on (click again to clear).

import type { ContributionData } from "../core/data.ts";
import { estimateLanguages, type LanguageUsage } from "../core/languages.ts";
import { daysInRange, peakCount } from "../core/stats.ts";
import { formatDate } from "../core/dates.ts";
import { statGroups } from "../core/summary.ts";
import { parseHex, toHex, type Rgb } from "../render/color.ts";
import { escapeXml } from "../render/escape.ts";
import { rampColor } from "../render/palette.ts";
import { buildScene, layoutCells, PAGE_PADDING, PAGE_VIEW, type Cell } from "../render/scene.ts";

const SVG_NS = "http://www.w3.org/2000/svg";

function byId<T extends Element>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`The page is missing #${id}`);
  return element as unknown as T;
}

const data = JSON.parse(byId<HTMLScriptElement>("data").textContent ?? "{}") as ContributionData;
const rangeDays = daysInRange(data.days, data.activityRange.from, data.activityRange.to);
const cells = layoutCells(rangeDays);
const peak = peakCount(rangeDays);
const languages = estimateLanguages(data.repositories, data.days, data.activityRange);

const dark = window.matchMedia("(prefers-color-scheme: dark)");
/** The color of a day with `count` contributions, from the ramp of the current theme. */
const heat = (count: number): Rgb => rampColor(dark.matches ? "dark" : "light", count, peak);
const emptyColor = (): Rgb => (dark.matches ? [33, 38, 45] : [208, 215, 222]);
const dimColor = (): Rgb => (dark.matches ? [58, 64, 72] : [176, 184, 192]);

let selected: LanguageUsage | null = null;

// ---- Scene ----

const svg = byId<SVGSVGElement>("scene");
const info = byId<HTMLElement>("info");
const MAX_DAY_LANGUAGES = 4; // languages named in the hover card; the rest are left out

const plate = document.createElementNS(SVG_NS, "polygon");
plate.setAttribute("class", "plate");
const gBoxes = document.createElementNS(SVG_NS, "g");
const gPin = document.createElementNS(SVG_NS, "g"); // a copy of the pinned (clicked) tower, drawn on top of its neighbors
gPin.setAttribute("id", "pin");
const gHover = document.createElementNS(SVG_NS, "g"); // the same for the tower under the pointer
gHover.setAttribute("id", "hover");
const gLabels = document.createElementNS(SVG_NS, "g");
svg.append(plate, gBoxes, gPin, gHover, gLabels);

let hovered: number | null = null; // index of the cell under the pointer
let pinned: number | null = null; // index of the clicked cell, kept until it is clicked again

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

interface DayLanguage {
  name: string;
  color: string;
  /** Estimated commits (rounded, at least 1); for "Other activity" the number of contributions. */
  amount: number;
  other: boolean;
}

/** The languages of a day, the biggest share first, then what the calendar counted beyond them ("Other activity": issues, pull requests, private work). */
function dayLanguages(date: string): DayLanguage[] {
  const named = languages
    .filter((l) => !l.other && (l.days[date] ?? 0) >= 0.5)
    .sort((a, b) => (b.days[date] ?? 0) - (a.days[date] ?? 0))
    .slice(0, MAX_DAY_LANGUAGES)
    .map((l) => ({ name: l.name, color: l.color, amount: Math.max(1, Math.round(l.days[date] ?? 0)), other: false }));
  const rest = languages.find((l) => l.other);
  const restDay = rest?.days[date] ?? 0;
  return restDay > 0 && rest ? [...named, { name: rest.name, color: rest.color, amount: Math.max(1, Math.round(restDay)), other: true }] : named;
}

const countText = (cell: Cell): string => (cell.count === 0 ? "No contributions" : `${cell.count} contribution${cell.count === 1 ? "" : "s"}`);
const dateText = (cell: Cell): string => `${WEEKDAYS[cell.weekday] ?? ""}, ${formatDate(cell.date, true)}`;
const amountText = (l: DayLanguage): string => (l.other ? `${l.amount}` : `~${l.amount}`);

/** Plain text for screen readers. */
function dayLabel(cell: Cell): string {
  const langs = dayLanguages(cell.date).map((l) => `${l.name} ${amountText(l)}`).join(", ");
  return `${dateText(cell)}: ${countText(cell)}${langs ? ` (${langs}, estimated)` : ""}`;
}

/** The day card: the date, the count, and the languages of the day. Names come from GitHub, so they are escaped. */
function dayInfo(cell: Cell, isPinned: boolean): string {
  const chips = dayLanguages(cell.date)
    .map((l) => `<span class="chip"><i style="background:${l.color}"></i>${escapeXml(l.name)} ${amountText(l)}</span>`)
    .join("");
  const langs = chips ? `<div class="dl">${chips}</div>` : "";
  const pin = isPinned ? `<div class="pin">Selected. Click it again, or press Esc, to clear.</div>` : "";
  return `<div class="when"><strong>${dateText(cell)}</strong><span class="count">${countText(cell)}</span></div>${langs}${pin}`;
}

const dayLabels = cells.map(dayLabel);

/** Normal view: heat colors. With a language selected: that language's days in its color, the rest dimmed. */
function colorOf(cell: Cell): Rgb {
  if (cell.count === 0) return emptyColor();
  if (selected === null) return heat(cell.count);
  return (selected.days[cell.date] ?? 0) > 0 ? parseHex(selected.color) : dimColor();
}

/** Draws the whole scene. It runs once at start and again when the selected language or the theme changes. */
function draw(): void {
  const scene = buildScene(cells, PAGE_VIEW, colorOf);
  const { minX, minY, maxX, maxY } = scene.bounds;
  const { sides, top, bottom } = PAGE_PADDING; // room for the cards above the calendar and for the color key below it
  svg.setAttribute("viewBox", `${minX - sides} ${minY - top} ${maxX - minX + 2 * sides} ${maxY - minY + top + bottom}`);
  plate.setAttribute("points", scene.plate);
  // Labels come from our own scene code and names come from GitHub, so every text goes through escapeXml.
  gBoxes.innerHTML = scene.boxes
    .map((box) => {
      const faces = box.faces.map((f) => `<polygon fill="${f.fill}" points="${f.points}"/>`).join("");
      return `<g data-i="${box.index}" role="img" aria-label="${escapeXml(dayLabels[box.index] ?? "")}">${faces}</g>`;
    })
    .join("");
  const text = (anchor: string, l: { text: string; x: number; y: number }): string =>
    `<text class="mlabel" text-anchor="${anchor}" x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}">${escapeXml(l.text)}</text>`;
  gLabels.innerHTML = scene.labels.map((l) => text("middle", l)).join("") + scene.weekdayLabels.map((l) => text("end", l)).join("");
  refresh(); // the boxes were replaced, so the copies of the hovered and the pinned tower and the card are made again
}

/** Puts a copy of a tower on top of its neighbors, or clears the group when there is none. */
function copyTower(group: SVGGElement, index: number | null): void {
  group.replaceChildren();
  const g = index === null ? null : gBoxes.querySelector(`g[data-i="${index}"]`);
  if (g !== null) group.append(g.cloneNode(true));
}

/**
 * Shows the state: the pinned tower and the one under the pointer get an outline on top, the others fade (CSS class
 * "hovering"), and the card shows the hovered day, or the pinned one when the pointer is on no tower.
 */
function refresh(): void {
  copyTower(gPin, pinned);
  copyTower(gHover, hovered !== null && hovered !== pinned ? hovered : null);
  svg.classList.toggle("hovering", hovered !== null || pinned !== null);
  const shown = hovered ?? pinned;
  const cell = shown === null ? undefined : cells[shown];
  info.innerHTML = cell === undefined ? "" : dayInfo(cell, shown === pinned);
}

const indexAt = (target: EventTarget | null): number | null => {
  const g = (target as Element | null)?.closest("g[data-i]");
  return g ? Number(g.getAttribute("data-i")) : null;
};

svg.addEventListener("pointerover", (e) => {
  hovered = indexAt(e.target);
  refresh();
});
svg.addEventListener("pointerleave", () => {
  hovered = null;
  refresh();
});
// A click on a tower selects it and keeps its card open; a click on it again, on the floor, or Esc clears it.
svg.addEventListener("click", (e) => {
  const index = indexAt(e.target);
  pinned = index === null || index === pinned ? null : index;
  refresh();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && pinned !== null) {
    pinned = null;
    refresh();
  }
});
dark.addEventListener("change", () => {
  draw(); // the empty-day, dimmed and ramp colors depend on the theme
  buildLegend();
});

// ---- Cards, legend, languages ----

/** One statistic: a big number (with a small unit), its name and, where it helps, a line below (a date or a date range). */
function stat(name: string, num: string, unit: string, sub: string): string {
  return (
    `<div class="stat"><div class="numrow"><span class="big">${num}</span>${unit ? `<span class="unit">${unit}</span>` : ""}</div>` +
    `<div class="label">${name}</div>${sub ? `<div class="sub">${sub}</div>` : ""}</div>`
  );
}

/** The numbers are two boxed groups stacked in the calendar's upper right corner: the contributions and the runs of days. */
function buildCards(): void {
  for (const group of statGroups(data, rangeDays)) {
    const stats = group.items.map((item) => stat(item.name, item.value, item.unit, item.sub)).join("");
    byId<HTMLElement>(group.id).innerHTML = `<div class="box"><h2>${group.title}</h2><div class="stats">${stats}</div></div>`;
  }
}

function buildLegend(): void {
  const top = Math.max(peak, 1);
  const color = (steps: number, i: number): string => toHex(heat(1 + ((top - 1) * i) / (steps - 1)));
  const legend = byId<HTMLElement>("legend");
  legend.title = "Contributions per day";
  // Five steps from the quietest day to the busiest one, with their counts at the ends (like the "Less ... More" key on GitHub).
  const squares = Array.from({ length: 5 }, (_, i) => `<span class="step" style="background:${color(5, i)}"></span>`).join("");
  legend.innerHTML = `<span>1</span><span class="steps">${squares}</span><span>${peak}</span>`;
}

const OTHER_HINT = "Counted by GitHub but not tied to a language: private work, pull requests, and commits in repositories without code.";

function buildLanguageList(): void {
  const list = byId<HTMLElement>("langs");
  const shown = languages.filter((l) => l.commits > 0);
  const max = Math.max(1, ...shown.map((l) => l.commits));
  const buttons: HTMLButtonElement[] = [];
  for (const lang of shown) {
    const days = Object.keys(lang.days).length;
    const count = Math.round(lang.commits);
    const amount = lang.other ? `${count} contribution${count === 1 ? "" : "s"}` : `~${count} commit${count === 1 ? "" : "s"}`;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "lang" + (lang.other ? " other" : "");
    button.setAttribute("aria-pressed", "false");
    // The details, on hover: how the estimate is made, or what "Other activity" is.
    button.title = `${lang.name}: ${amount} on ${days} days` + (lang.other ? `\n${OTHER_HINT}` : " (estimated from repository language shares)");
    // Names come from GitHub, so they are escaped; colors were checked to be #rrggbb in estimateLanguages.
    button.innerHTML =
      `<span class="swatch" style="background:${lang.color}"></span><span class="lname">${escapeXml(lang.name)}</span>` +
      `<span class="amount">${amount}</span>` +
      `<span class="bar"><span style="width:${(lang.commits / max) * 100}%;background:${lang.color}"></span></span>`;
    button.addEventListener("click", () => {
      selected = selected === lang ? null : lang;
      buttons.forEach((b) => b.setAttribute("aria-pressed", "false"));
      if (selected) button.setAttribute("aria-pressed", "true");
      draw();
    });
    buttons.push(button);
    list.appendChild(button);
  }
}

buildCards();
buildLegend();
buildLanguageList();
draw();
