// Browser code of the interactive page: a fixed 3D contribution calendar with summary cards, a radar and a
// clickable language list. It is bundled into one script by src/build/bundle.ts.
// The geometry comes from src/render/scene.ts, the same code that draws the README image.
//
// The view does not move: no rotation, tilt or zoom, so the picture always looks the way it was designed.
// Interaction: hover a day for details; click a language to light up the days it appears on (click again to clear).

import type { ContributionData } from "../core/data.ts";
import { estimateLanguages, type LanguageUsage } from "../core/languages.ts";
import { activeDayCount, daysInRange, peakCount, radarAxes } from "../core/stats.ts";
import { streaks } from "../core/streaks.ts";
import { heatColor, parseHex, toHex, type Rgb } from "../render/color.ts";
import { escapeXml } from "../render/escape.ts";
import { radarMarkup, RADAR_VIEWBOX } from "../render/radar.ts";
import { buildScene, DEFAULT_VIEW, layoutCells, type Cell } from "../render/scene.ts";

const SVG_NS = "http://www.w3.org/2000/svg";
const SCENE_PADDING = 24; // pixels around the calendar inside the picture, in scene units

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
const emptyColor = (): Rgb => (dark.matches ? [33, 38, 45] : [208, 215, 222]);
const dimColor = (): Rgb => (dark.matches ? [58, 64, 72] : [176, 184, 192]);

let selected: LanguageUsage | null = null;

// ---- Scene ----

const svg = byId<SVGSVGElement>("scene");
const info = byId<HTMLElement>("info");
const defaultInfo = `${data.recent.total} contributions in the last 12 months`;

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
  if (selected === null) return heatColor(cell.count, peak);
  return (selected.days[cell.date] ?? 0) > 0 ? parseHex(selected.color) : dimColor();
}

/** Draws the whole scene. It runs once at start and again when the selected language or the theme changes. */
function draw(): void {
  const scene = buildScene(cells, DEFAULT_VIEW, colorOf);
  const { minX, minY, maxX, maxY } = scene.bounds;
  const pad = SCENE_PADDING;
  svg.setAttribute("viewBox", `${minX - pad} ${minY - pad} ${maxX - minX + 2 * pad} ${maxY - minY + 2 * pad}`);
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
dark.addEventListener("change", draw); // the empty-day and dimmed colors depend on the theme

// ---- Cards, legend, radar, languages ----

function buildCards(): void {
  const run = streaks(data.days, today);
  const items = [
    { num: String(data.recent.total), name: "Contributions", sub: "last 12 months" },
    { num: String(activeDayCount(rangeDays)), name: "Active days", sub: `of ${rangeDays.length}` },
    { num: String(run.current.length), name: "Current streak", sub: run.current.end ? `ends ${run.current.end}` : "no activity today" },
    { num: String(run.longest.length), name: "Longest streak", sub: run.longest.start ? `${run.longest.start} to ${run.longest.end}` : "no activity yet" },
  ];
  byId<HTMLElement>("cards").innerHTML = items
    .map((c) => `<div class="card"><div class="num">${c.num}</div><div class="name">${c.name}</div><div class="sub">${c.sub}</div></div>`)
    .join("");
}

function buildLegend(): void {
  const steps = 8;
  const stops = Array.from({ length: steps }, (_, i) => toHex(heatColor(1 + ((Math.max(peak, 1) - 1) * i) / (steps - 1), peak)));
  byId<HTMLElement>("legend").innerHTML =
    `<span>1</span><span class="ramp" style="background:linear-gradient(90deg,${stops.join(",")})"></span>` +
    `<span>${peak} contributions a day</span>`;
}

function buildRadar(): void {
  byId<HTMLElement>("radar").innerHTML =
    `<svg viewBox="${RADAR_VIEWBOX}" role="img" aria-label="Activity radar">${radarMarkup(radarAxes(data.recent))}</svg>`;
}

function buildLanguageList(): void {
  const list = byId<HTMLElement>("langs");
  const langInfo = byId<HTMLElement>("langinfo");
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
    // Names come from GitHub, so they are escaped; colors were checked to be #rrggbb in estimateLanguages.
    button.innerHTML =
      `<span class="swatch" style="background:${lang.color}"></span><span class="lname">${escapeXml(lang.name)}</span>` +
      `<span class="amount">${amount}</span>` +
      `<span class="bar"><span style="width:${(lang.commits / max) * 100}%;background:${lang.color}"></span></span>`;
    button.addEventListener("click", () => {
      selected = selected === lang ? null : lang;
      buttons.forEach((b) => b.setAttribute("aria-pressed", "false"));
      if (selected) button.setAttribute("aria-pressed", "true");
      langInfo.textContent = selected
        ? `${lang.name}: ${amount} on ${days} days` + (lang.other ? "" : " (estimated from repository language shares)")
        : "";
      draw();
    });
    buttons.push(button);
    list.appendChild(button);
  }
}

buildCards();
buildLegend();
buildRadar();
buildLanguageList();
info.textContent = defaultInfo;
draw();
