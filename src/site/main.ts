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
import { statGroups, type StatItem } from "../core/summary.ts";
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
const help = byId<HTMLButtonElement>("help");
const helpText = byId<HTMLElement>("helptext");

function setHelp(open: boolean): void {
  helpText.hidden = !open;
  help.setAttribute("aria-expanded", String(open));
}
// The intro: first the empty calendar fades in (the plate and a flat grey tile for every day), then the towers of the days with
// contributions rise out of their tiles one after another in date order, day by day. All timings in milliseconds; the animation
// lengths match the CSS of #scene.intro.
const WAVE_START_MS = 350; // the towers wait for the empty calendar
const WAVE_SPAN_MS = 2150; // from the first tower to the last one
const WAVE_RISE_MS = 500;

const MAX_DAY_LANGUAGES = 4; // languages named in the hover card; the rest are left out

const plate = document.createElementNS(SVG_NS, "polygon");
plate.setAttribute("class", "plate");
const gTiles = document.createElementNS(SVG_NS, "g"); // grey tiles under the days with contributions; only while the intro plays
gTiles.setAttribute("id", "tiles");
const gBoxes = document.createElementNS(SVG_NS, "g");
gBoxes.setAttribute("id", "boxes");
const gPin = document.createElementNS(SVG_NS, "g"); // a copy of the pinned (clicked) tower, drawn on top of its neighbors
gPin.setAttribute("id", "pin");
const gHover = document.createElementNS(SVG_NS, "g"); // the same for the tower under the pointer
gHover.setAttribute("id", "hover");
const gLabels = document.createElementNS(SVG_NS, "g");
svg.append(plate, gTiles, gBoxes, gPin, gHover, gLabels);

let hovered: number | null = null; // index of the cell under the pointer
let pinned: number | null = null; // index of the clicked cell, kept until it is clicked again
/** A period of days behind a summary card (the busiest day, a run); "day" opens that day's card, "run" a card for the period. */
interface Period {
  name: string;
  label: string;
  from: string;
  to: string;
  kind: "day" | "run";
}
const periods = new Map<HTMLElement, Period>(); // the period behind each summary card
let hoveredRange: Period | null = null; // the card under the pointer: its days are highlighted
let pinnedRange: Period | null = null; // the run card that was clicked, kept like a pinned day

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
  // The intro order: the days with contributions in date order, evenly spaced, so every tower has its own moment.
  const towerRank = new Map<number, number>();
  cells.forEach((c, i) => {
    if (c.count > 0) towerRank.set(i, towerRank.size);
  });
  const towerStep = WAVE_SPAN_MS / Math.max(1, towerRank.size - 1);
  // Only while the intro plays: a flat tile under every day with contributions, so there is no gap in the empty calendar.
  if (svg.classList.contains("intro")) {
    // The same calendar with every day flat: a tile where a tower will stand.
    const flat = buildScene(cells.map((c) => ({ ...c, count: 0 })), PAGE_VIEW, () => emptyColor());
    gTiles.innerHTML = flat.boxes
      .filter((b) => (cells[b.index]?.count ?? 0) > 0)
      .map((b) => `<g>${b.faces.map((f) => `<polygon fill="${f.fill}" points="${f.points}"/>`).join("")}</g>`)
      .join("");
  } else {
    gTiles.replaceChildren();
  }
  // Labels come from our own scene code and names come from GitHub, so every text goes through escapeXml.
  gBoxes.innerHTML = scene.boxes
    .map((box) => {
      const faces = box.faces.map((f) => `<polygon fill="${f.fill}" points="${f.points}"/>`).join("");
      const cell = cells[box.index];
      // Only a day with contributions is a tower that rises in the intro; an empty day stays a flat tile (marked data-e) that fades in with the plate.
      const empty = cell === undefined || cell.count === 0;
      const delay = WAVE_START_MS + (towerRank.get(box.index) ?? 0) * towerStep;
      return `<g data-i="${box.index}"${empty ? " data-e" : ""} style="--d:${Math.round(delay)}ms" role="img" aria-label="${escapeXml(dayLabels[box.index] ?? "")}">${faces}</g>`;
    })
    .join("");
  const text = (anchor: string, l: { text: string; x: number; y: number }): string =>
    `<text class="mlabel" text-anchor="${anchor}" x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}">${escapeXml(l.text)}</text>`;
  gLabels.innerHTML = scene.labels.map((l) => text("middle", l)).join("") + scene.weekdayLabels.map((l) => text("end", l)).join("");
  refresh(); // the boxes were replaced, so the copies of the hovered and the pinned tower and the card are made again
}

/** Puts copies of towers on top of their neighbors, or clears the group when there are none. */
function copyTowers(group: SVGGElement, indices: number[]): void {
  group.replaceChildren();
  for (const index of indices) {
    const g = gBoxes.querySelector(`g[data-i="${index}"]`);
    if (g !== null) group.append(g.cloneNode(true));
  }
}

/** The card for a period: what it is, and the contributions on those days. */
function rangeInfo(range: Period, indices: number[], isPinned: boolean): string {
  const total = indices.reduce((sum, i) => sum + (cells[i]?.count ?? 0), 0);
  const pin = isPinned ? `<div class="pin">Selected. Click it again, or press Esc, to clear.</div>` : "";
  return `<div class="when"><strong>${escapeXml(range.name)}: ${escapeXml(range.label)}</strong><span class="count">${total} contribution${total === 1 ? "" : "s"}</span></div>${pin}`;
}

const periodCells = (p: Period): number[] => cells.flatMap((c, i) => (c.date >= p.from && c.date <= p.to ? [i] : []));

/** Whether a summary card is the selected one: its day is the pinned tower, or its run is the pinned run. */
const isSelected = (p: Period): boolean => (p.kind === "day" ? pinned !== null && cells[pinned]?.date === p.from : pinnedRange === p);

/**
 * Shows the state: the pinned day or run, and what is under the pointer (a tower, or the days of a summary card), get an
 * outline on top and the others fade (CSS class "hovering"). The card shows what the pointer is on, or else the pinned one.
 * A summary card that is already selected shows its selection, not a hover preview.
 */
function refresh(): void {
  const preview = hoveredRange !== null && !isSelected(hoveredRange) ? hoveredRange : null;
  const previewCells = preview === null ? [] : periodCells(preview);
  const runCells = pinnedRange === null ? [] : periodCells(pinnedRange);
  const pinCells = pinned !== null ? [pinned] : runCells;
  const hover = previewCells.length > 0 ? previewCells : hovered !== null ? [hovered] : [];
  copyTowers(gPin, pinCells);
  copyTowers(gHover, hover.filter((i) => !pinCells.includes(i)));
  svg.classList.toggle("hovering", hover.length > 0 || pinCells.length > 0);
  for (const el of document.querySelectorAll<HTMLElement>(".stat[data-from]")) {
    const selected = isSelected(periods.get(el) as Period);
    el.classList.toggle("pinned", selected);
    el.setAttribute("aria-pressed", String(selected));
  }
  if (preview !== null && previewCells.length > 0) info.innerHTML = rangeInfo(preview, previewCells, false);
  else if (hovered !== null && cells[hovered] !== undefined) info.innerHTML = dayInfo(cells[hovered] as Cell, hovered === pinned);
  else if (pinned !== null && cells[pinned] !== undefined) info.innerHTML = dayInfo(cells[pinned] as Cell, true);
  else if (pinnedRange !== null && runCells.length > 0) info.innerHTML = rangeInfo(pinnedRange, runCells, true);
  else info.innerHTML = "";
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
help.addEventListener("click", () => setHelp(helpText.hasAttribute("hidden")));
document.addEventListener("click", (e) => {
  if (!helpText.hidden && !helpText.contains(e.target as Node) && e.target !== help) setHelp(false); // a click anywhere else closes it
});
// A click on a tower selects it and keeps its card open; a click on it again, on the floor, or Esc clears it.
svg.addEventListener("click", (e) => {
  const index = indexAt(e.target);
  pinned = index === null || index === pinned ? null : index;
  pinnedRange = null;
  refresh();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !helpText.hidden) {
    setHelp(false); // Esc closes the help first and leaves the selection alone
    help.focus();
    return;
  }
  if (e.key === "Escape" && (pinned !== null || pinnedRange !== null)) {
    pinned = null;
    pinnedRange = null;
    refresh();
  }
});
dark.addEventListener("change", () => {
  draw(); // the empty-day, dimmed and ramp colors depend on the theme
  buildLegend();
});

// ---- Cards, legend, languages ----

/**
 * One statistic: a big number (with a small unit), its name and, where it helps, a line below (a date or a date range).
 * A statistic that is a period of days can be hovered or focused to highlight those days on the calendar, and clicked to keep them selected.
 */
function stat(item: StatItem): string {
  const { name, value, unit, sub, range } = item;
  const hover = range
    ? ` data-from="${range.from}" data-to="${range.to}" data-name="${escapeXml(name)}" data-label="${escapeXml(sub)}" data-kind="${range.kind}" role="button" aria-pressed="false" tabindex="0"`
    : "";
  return (
    `<div class="stat"${hover}><div class="numrow"><span class="big">${value}</span>${unit ? `<span class="unit">${unit}</span>` : ""}</div>` +
    `<div class="label">${name}</div>${sub ? `<div class="sub">${sub}</div>` : ""}</div>`
  );
}

/** The numbers are two boxed groups stacked in the calendar's upper right corner: the contributions and the runs of days. */
function buildCards(): void {
  for (const group of statGroups(data, rangeDays)) {
    const stats = group.items.map(stat).join("");
    byId<HTMLElement>(group.id).innerHTML = `<div class="box"><h2>${group.title}</h2><div class="stats">${stats}</div></div>`;
  }
  for (const el of document.querySelectorAll<HTMLElement>(".stat[data-from]")) {
    const period: Period = {
      name: el.dataset.name ?? "",
      label: el.dataset.label ?? "",
      from: el.dataset.from ?? "",
      to: el.dataset.to ?? "",
      kind: el.dataset.kind === "day" ? "day" : "run",
    };
    periods.set(el, period);
    const toggle = (): void => {
      const inside = periodCells(period);
      if (inside.length === 0) return; // the days are outside the calendar
      if (period.kind === "day") {
        const index = inside[0] as number;
        pinned = pinned === index ? null : index;
        pinnedRange = null;
      } else {
        pinnedRange = pinnedRange === period ? null : period;
        pinned = null;
      }
      refresh();
    };
    el.addEventListener("pointerenter", () => {
      hoveredRange = period;
      refresh();
    });
    el.addEventListener("pointerleave", () => {
      hoveredRange = null;
      refresh();
    });
    el.addEventListener("focus", () => {
      hoveredRange = period;
      refresh();
    });
    el.addEventListener("blur", () => {
      hoveredRange = null;
      refresh();
    });
    el.addEventListener("click", toggle);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle();
      }
    });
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
    button.title = `${lang.name}: ${amount} on ${days} day${days === 1 ? "" : "s"}` + (lang.other ? `\n${OTHER_HINT}` : " (estimated from repository language shares)");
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
svg.classList.add("intro");
draw();
// The class goes away after the wave, so a redraw for a theme or language change does not play it again.
setTimeout(() => {
  svg.classList.remove("intro");
  gTiles.replaceChildren();
}, WAVE_START_MS + WAVE_SPAN_MS + WAVE_RISE_MS + 200);
