// Browser code of the interactive page: a fixed 3D contribution calendar with summary cards and a
// clickable language list. It is bundled into one script by src/build/bundle.ts.
// The geometry comes from src/render/scene.ts, the same code that draws the README image.
//
// The view does not move: no rotation, tilt or zoom, so the picture always looks the way it was designed.
// Interaction: hover a day for details, click it to keep it open (the arrow keys move between days, Enter keeps one open);
// click a language, the busiest day or a run to light up its days (click again to clear). The rules for what is shown
// live in src/render/selection.ts and src/render/dayinfo.ts, where they are tested.

import type { ContributionData } from "../core/data.ts";
import { barShares, estimateLanguages, hasNamedLanguage, languageAmount, listedLanguages, NO_LANGUAGE_NOTE, otherActivityHint, type LanguageUsage } from "../core/languages.ts";
import { daysInRange, peakCount } from "../core/stats.ts";
import { statGroups, type StatItem } from "../core/summary.ts";
import { parseHex, toHex, type Rgb } from "../render/color.ts";
import { dayCardHtml, dayLabel, dayLanguages, periodCardHtml } from "../render/dayinfo.ts";
import { escapeXml } from "../render/escape.ts";
import { introDelays } from "../render/intro.ts";
import { rampColor } from "../render/palette.ts";
import { fitMaxHeight, type Box } from "../render/clearance.ts";
import { buildScene, layoutCells, PAGE_PADDING, PAGE_VIEW, PORTRAIT_MAX_WIDTH, PORTRAIT_PADDING, PORTRAIT_VIEW, TOWER_MAX_HEIGHT, type Cell, type Scene, type View } from "../render/scene.ts";
import { activeFolds, clearPins, foldAction, isSelected, moveCursor, NO_SELECTION, pinDay, pinPeriod, viewOf, type FoldState, type Period, type Selection } from "../render/selection.ts";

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
// Upright screens get a taller view of the calendar; the layout in site-page.ts switches at the same width.
const upright = window.matchMedia(`(max-width:${PORTRAIT_MAX_WIDTH}px)`);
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

let sel: Selection = NO_SELECTION; // what is hovered, focused, clicked: see src/render/selection.ts
const periods = new Map<HTMLElement, Period>(); // the period behind each summary card

const dayLangs = cells.map((c) => dayLanguages(languages, c.date));
const dayLabels = cells.map((c, i) => dayLabel(c, dayLangs[i] ?? []));
const delays = introDelays(cells.map((c) => c.count), WAVE_START_MS, WAVE_SPAN_MS);

/** Normal view: heat colors. With a language selected: that language's days in its color, the rest dimmed. */
function colorOf(cell: Cell): Rgb {
  if (cell.count === 0) return emptyColor();
  if (selected === null) return heat(cell.count);
  return (selected.days[cell.date] ?? 0) > 0 ? parseHex(selected.color) : dimColor();
}

/** Draws the whole scene. It runs once at start and again when the selected language or the theme changes. */
/** The cards that lie over the calendar, in the units of the scene (what the towers must keep clear of). Cards that are not shown (a folded group on a phone) are left out. */
function cardsInScene(): Box[] {
  const matrix = svg.getScreenCTM();
  if (matrix === null || matrix.a === 0) return [];
  const inverse = matrix.inverse();
  const boxes: Box[] = [];
  for (const element of document.querySelectorAll<HTMLElement>("#contributions .box, #runs .box")) {
    const r = element.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const a = new DOMPoint(r.left, r.top).matrixTransform(inverse);
    const b = new DOMPoint(r.right, r.bottom).matrixTransform(inverse);
    boxes.push({ left: a.x, top: a.y, right: b.x, bottom: b.y });
  }
  return boxes;
}

/** Builds the scene, sets the view box, and lowers the tallest tower until no tower reaches a card (lowering moves the view box, so it is repeated a few times). */
function place(view: View, colorFn: (cell: Cell) => Rgb): Scene {
  const { sides, top, bottom } = upright.matches ? PORTRAIT_PADDING : PAGE_PADDING; // room for the cards above the calendar and for the color key below it
  let maxHeight = TOWER_MAX_HEIGHT;
  let scene = buildScene(cells, view, colorFn, maxHeight);
  for (let pass = 0; pass < 6; pass++) {
    const { minX, minY, maxX, maxY } = scene.bounds;
    svg.setAttribute("viewBox", `${minX - sides} ${minY - top} ${maxX - minX + 2 * sides} ${maxY - minY + top + bottom}`);
    const scale = svg.getScreenCTM()?.a ?? 1; // pixels per scene unit, to keep a gap of 8 pixels
    const allowed = fitMaxHeight(scene, cells, view, cardsInScene(), 8 / (scale > 0 ? scale : 1));
    if (allowed >= maxHeight - 0.02) break;
    maxHeight = allowed;
    scene = buildScene(cells, view, colorFn, maxHeight);
  }
  const { minX, minY, maxX, maxY } = scene.bounds;
  svg.setAttribute("viewBox", `${minX - sides} ${minY - top} ${maxX - minX + 2 * sides} ${maxY - minY + top + bottom}`);
  return scene;
}

let drawnWidth = 0; // the width of the picture when it was last drawn

function draw(): void {
  const view = upright.matches ? PORTRAIT_VIEW : PAGE_VIEW;
  const scene = place(view, colorOf);
  drawnWidth = svg.clientWidth;
  plate.setAttribute("points", scene.plate);
  // Only while the intro plays: a flat tile under every day with contributions, so there is no gap in the empty calendar.
  if (svg.classList.contains("intro")) {
    // The same calendar with every day flat: a tile where a tower will stand.
    const flat = buildScene(cells.map((c) => ({ ...c, count: 0 })), view, () => emptyColor());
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
      const delay = delays[box.index] ?? WAVE_START_MS;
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

/** What the day card holds for the current selection. */
function cardHtml(card: ReturnType<typeof viewOf>["card"]): string {
  if (card.kind === "day") {
    const cell = cells[card.index];
    return cell === undefined ? "" : dayCardHtml(cell, dayLangs[card.index] ?? [], card.pinned);
  }
  if (card.kind === "period") {
    const total = card.cells.reduce((sum, i) => sum + (cells[i]?.count ?? 0), 0);
    return periodCardHtml(card.period.name, card.period.label, total, card.pinned);
  }
  return "";
}

/** Shows the selection: the days in `pin` and `hover` get an outline on top and the others fade (CSS class "hovering"). */
function refresh(): void {
  const view = viewOf(sel, cells);
  copyTowers(gPin, view.pin);
  copyTowers(gHover, view.hover);
  svg.classList.toggle("hovering", view.dimmed);
  for (const [el, period] of periods) {
    const on = isSelected(sel, cells, period);
    el.classList.toggle("pinned", on);
    el.setAttribute("aria-pressed", String(on));
  }
  info.innerHTML = cardHtml(view.card);
  syncFolds();
}

const indexAt = (target: EventTarget | null): number | null => {
  const g = (target as Element | null)?.closest("g[data-i]");
  return g ? Number(g.getAttribute("data-i")) : null;
};

/** Changes the selection and shows it. */
function select(next: Selection): void {
  sel = next;
  refresh();
}

svg.addEventListener("pointerover", (e) => select({ ...sel, hovered: indexAt(e.target) }));
svg.addEventListener("pointerleave", () => select({ ...sel, hovered: null }));
help.addEventListener("click", () => setHelp(helpText.hasAttribute("hidden")));
document.addEventListener("click", (e) => {
  if (!helpText.hidden && !helpText.contains(e.target as Node) && e.target !== help) setHelp(false); // a click anywhere else closes it
});
// A click on a tower selects it and keeps its card open; a click on it again, on the floor, or Esc clears it.
svg.addEventListener("click", (e) => select(pinDay(sel, indexAt(e.target))));
// Keyboard: Tab onto the calendar, arrows move by a day (left, right) or a week (up, down), Home and End go to the ends,
// Enter or Space keeps the day open.
svg.addEventListener("focus", () => {
  if (svg.matches(":focus-visible") && sel.cursor === null) select({ ...sel, cursor: sel.pinned ?? Math.max(0, cells.length - 1) });
});
svg.addEventListener("blur", () => select({ ...sel, cursor: null }));
svg.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && sel.cursor !== null) {
    e.preventDefault();
    select(pinDay(sel, sel.cursor));
    return;
  }
  const next = moveCursor(sel.cursor, e.key, cells.length);
  if (next !== undefined) {
    e.preventDefault();
    select({ ...sel, cursor: next });
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!helpText.hidden) {
    setHelp(false); // Esc closes the help first and leaves the selection alone
    help.focus();
  } else if (sel.pinned !== null || sel.pinnedPeriod !== null) {
    select(clearPins(sel));
  }
});
// The cards keep their size while the picture grows and shrinks with the window, so what they cover changes: fit the towers again.
new ResizeObserver(() => {
  if (Math.abs(svg.clientWidth - drawnWidth) >= 2) draw();
}).observe(svg);
upright.addEventListener("change", draw); // a turned device or a resized window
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
    const toggle = (): void => select(pinPeriod(sel, cells, period));
    el.addEventListener("pointerenter", () => select({ ...sel, hoveredPeriod: period }));
    el.addEventListener("pointerleave", () => select({ ...sel, hoveredPeriod: null }));
    el.addEventListener("focus", () => select({ ...sel, hoveredPeriod: period }));
    el.addEventListener("blur", () => select({ ...sel, hoveredPeriod: null }));
    el.addEventListener("click", toggle);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle();
      }
    });
  }
}

// ---- Folded groups (phones) ----
// On phones the two number groups and the languages are folded into three tabs. Only one is open at a time. A group opens by itself
// when something in it becomes selected and folds again when that is cleared; a tap on its tab opens or folds it by hand.

const FOLDS: { id: keyof FoldState; label: string; group: string }[] = [
  { id: "contributions", label: "Contributions", group: "contributions" },
  { id: "runs", label: "Runs", group: "runs" },
  { id: "languages", label: "Languages", group: "langpanel" },
];
let openFold: keyof FoldState | null = null;
let foldActive: FoldState = { contributions: false, runs: false, languages: false };
const foldButtons = new Map<keyof FoldState, HTMLButtonElement>();

function renderFolds(): void {
  byId<HTMLElement>("folds").classList.toggle("has-open", openFold !== null); // the other tabs step aside while a group is open
  for (const { id, group } of FOLDS) {
    byId<HTMLElement>(group).classList.toggle("open", openFold === id);
    const button = foldButtons.get(id);
    if (!button) continue;
    button.setAttribute("aria-expanded", String(openFold === id));
    button.classList.toggle("active", foldActive[id]);
  }
}

/** Opens or folds the groups whose selection just changed, and marks the tabs that hold a selection. */
function syncFolds(): void {
  const next = activeFolds(sel, cells, [...periods.values()], selected !== null);
  for (const { id } of FOLDS) {
    const action = foldAction(foldActive[id], next[id]);
    if (action === "open") openFold = id;
    else if (action === "close" && openFold === id) openFold = null;
  }
  foldActive = next;
  renderFolds();
}

function buildFolds(): void {
  const bar = byId<HTMLElement>("folds");
  for (const { id, label, group } of FOLDS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "fold";
    button.textContent = label;
    button.setAttribute("aria-controls", group);
    button.addEventListener("click", () => {
      openFold = openFold === id ? null : id;
      renderFolds();
    });
    foldButtons.set(id, button);
    bar.appendChild(button);
  }
  renderFolds();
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
  const shown = listedLanguages(languages).filter((l) => l.commits > 0);
  const shares = barShares(shown); // the bar of a row is its share of all contributions
  if (!hasNamedLanguage(shown)) {
    const note = document.createElement("p");
    note.className = "langnote";
    note.textContent = NO_LANGUAGE_NOTE;
    list.appendChild(note);
  }
  const buttons: HTMLButtonElement[] = [];
  for (const [i, lang] of shown.entries()) {
    const days = Object.keys(lang.days).length;
    const amount = languageAmount(lang);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "lang" + (lang.other ? " other" : "");
    button.setAttribute("aria-pressed", "false");
    // The details, on hover: how the estimate is made, or what "Other activity" is.
    button.title = `${lang.name}: ${amount} on ${days} day${days === 1 ? "" : "s"}` + (lang.other ? `\n${otherActivityHint()}` : " (estimated from repository language shares)");
    // Names come from GitHub, so they are escaped; colors were checked to be #rrggbb in estimateLanguages.
    button.innerHTML =
      `<span class="swatch" style="background:${lang.color}"></span><span class="lname">${escapeXml(lang.name)}</span>` +
      `<span class="amount">${amount}</span>` +
      `<span class="bar"><span style="width:${(shares[i] ?? 0) * 100}%;background:${lang.color}"></span></span>`;
    button.addEventListener("click", () => {
      selected = selected === lang ? null : lang;
      buttons.forEach((b) => b.setAttribute("aria-pressed", "false"));
      if (selected) button.setAttribute("aria-pressed", "true");
      draw();
      syncFolds();
    });
    buttons.push(button);
    list.appendChild(button);
  }
}

buildCards();
buildLegend();
buildLanguageList();
buildFolds();
svg.classList.add("intro");
draw();
// The class goes away after the wave, so a redraw for a theme or language change does not play it again.
setTimeout(() => {
  svg.classList.remove("intro");
  gTiles.replaceChildren();
}, WAVE_START_MS + WAVE_SPAN_MS + WAVE_RISE_MS + 200);
