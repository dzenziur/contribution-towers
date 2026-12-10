// Browser code of the interactive page: a fixed 3D contribution calendar with summary cards and a
// clickable language list. It is bundled into one script by src/build/bundle.ts.
// The geometry comes from src/render/scene.ts, the same code that draws the README image.
//
// The view does not move: no rotation, tilt or zoom, so the picture always looks the way it was designed.
// Interaction: hover a day for details; click a language to light up the days it appears on (click again to clear).

import type { ContributionData } from "../core/data.ts";
import { estimateLanguages, type LanguageUsage } from "../core/languages.ts";
import { activeDayCount, bestDay, daysInRange, peakCount } from "../core/stats.ts";
import { formatDate, formatDateRange } from "../core/dates.ts";
import { streaks, type Streak } from "../core/streaks.ts";
import { parseHex, toHex, type Rgb } from "../render/color.ts";
import { escapeXml } from "../render/escape.ts";
import { rampColor } from "../render/palette.ts";
import { buildScene, layoutCells, PAGE_VIEW, type Cell } from "../render/scene.ts";

const SVG_NS = "http://www.w3.org/2000/svg";
const SCENE_PADDING = 12; // pixels around the calendar inside the picture, in scene units
const KEY_ROOM = 40; // extra room under the calendar for the color key, in scene units
const CARDS_ROOM = 36; // extra room above the calendar so the cards in the upper right clear it, in scene units

function byId<T extends Element>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`The page is missing #${id}`);
  return element as unknown as T;
}

const data = JSON.parse(byId<HTMLScriptElement>("data").textContent ?? "{}") as ContributionData;
const today = data.generatedAt.slice(0, 10);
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
const defaultInfo = ""; // nothing to say until a day is hovered

const plate = document.createElementNS(SVG_NS, "polygon");
plate.setAttribute("class", "plate");
const gBoxes = document.createElementNS(SVG_NS, "g");
const gLabels = document.createElementNS(SVG_NS, "g");
svg.append(plate, gBoxes, gLabels);

function dayLanguages(date: string): string {
  return languages
    .filter((l) => !l.other && (l.days[date] ?? 0) >= 0.5)
    .sort((a, b) => (b.days[date] ?? 0) - (a.days[date] ?? 0))
    .map((l) => `${l.name} ${(l.days[date] ?? 0).toFixed(1)}`)
    .join(", ");
}

function dayLabel(cell: Cell): string {
  const langs = dayLanguages(cell.date);
  return `${cell.date}: ${cell.count} contribution${cell.count === 1 ? "" : "s"}${langs ? ` (${langs})` : ""}`;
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
  const pad = SCENE_PADDING;
  const topPad = pad + CARDS_ROOM; // the cards sit over the upper right
  const bottomPad = pad + KEY_ROOM; // the color key sits under the calendar
  svg.setAttribute("viewBox", `${minX - pad} ${minY - topPad} ${maxX - minX + 2 * pad} ${maxY - minY + topPad + bottomPad}`);
  plate.setAttribute("points", scene.plate);
  // Labels come from our own scene code and names come from GitHub, so every text goes through escapeXml.
  gBoxes.innerHTML = scene.boxes
    .map((box) => {
      const faces = box.faces.map((f) => `<polygon fill="${f.fill}" points="${f.points}"/>`).join("");
      return `<g data-i="${box.index}"><title>${escapeXml(dayLabels[box.index] ?? "")}</title>${faces}</g>`;
    })
    .join("");
  const text = (anchor: string, l: { text: string; x: number; y: number }): string =>
    `<text class="mlabel" text-anchor="${anchor}" x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}">${escapeXml(l.text)}</text>`;
  gLabels.innerHTML = scene.labels.map((l) => text("middle", l)).join("") + scene.weekdayLabels.map((l) => text("end", l)).join("");
}

svg.addEventListener("pointerover", (e) => {
  const g = (e.target as Element).closest("g[data-i]");
  const label = g ? dayLabels[Number(g.getAttribute("data-i"))] : undefined;
  if (label !== undefined) info.textContent = label;
});
svg.addEventListener("pointerleave", () => {
  info.textContent = defaultInfo;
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
  const year = Number(today.slice(0, 4));
  const run = streaks(data.days, today);
  const runStat = (name: string, s: Streak): string =>
    stat(name, String(s.length), s.length === 1 ? "day" : "days", s.start && s.end ? formatDateRange(s.start, s.end, year) : "none yet");
  const busiest = bestDay(rangeDays);
  const group = (id: string, title: string, stats: string): void => {
    byId<HTMLElement>(id).innerHTML = `<div class="box"><h2>${title}</h2><div class="stats">${stats}</div></div>`;
  };
  group(
    "contributions",
    "Contributions",
    stat("Total", String(data.recent.total), "", formatDateRange(data.activityRange.from, data.activityRange.to, year)) +
      stat("Busiest day", busiest ? String(busiest.count) : "0", "", busiest ? formatDate(busiest.date, !busiest.date.startsWith(`${year}-`)) : "none yet") +
      stat("Active days", String(activeDayCount(rangeDays)), "", ""),
  );
  group("runs", "Runs", runStat("Longest run", run.longest) + runStat("Current run", run.current));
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
    button.title = `${lang.name}: ${amount} on ${days} days` + (lang.other ? "" : " (estimated from repository language shares)"); // the details, on hover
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
info.textContent = defaultInfo;
draw();
