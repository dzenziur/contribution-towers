// The image for a profile README: one self-contained animated SVG that looks like the interactive page:
// the calendar fills the picture, the numbers sit in two cards in the upper right, the languages in the
// lower left and the color key in the lower right. Pure: data in, string out.
//
// What a README image can do (checked on 2026-12-07 against a real repository, see BRIEF.md): CSS animations
// and prefers-color-scheme work; hover, scripts and links inside the SVG do not. So the only motion is a CSS
// animation: the empty calendar, then the towers rise one after another, stay, fade out and rise again, a few
// plays in all (see intro.ts); the last play stays, so the picture ends still. A hint points to the interactive
// page (the README wraps the whole picture in the link).
//
// Colors: the towers use the same ramp per theme as the page (palette.ts). Their fills are CSS rules on a few
// quantized levels, one set for the light and one for the dark theme, instead of a color on every polygon.

import type { ContributionData } from "../core/data.ts";
import { barShares, estimateLanguages, hasNamedLanguage, languageAmount, listedLanguages, NO_LANGUAGE_NOTE } from "../core/languages.ts";
import { daysInRange, peakCount } from "../core/stats.ts";
import { statGroups, type StatGroup } from "../core/summary.ts";
import { shade, toHex, type Rgb } from "./color.ts";
import { escapeXml } from "./escape.ts";
import { loopDelays, loopKeyframes, loopMs, README_LOOP } from "./intro.ts";
import { rampAt, rampPosition, type Theme } from "./palette.ts";
import { fitMaxHeight, type Box } from "./clearance.ts";
import { buildScene, layoutCells, PAGE_PADDING, PAGE_VIEW, TOWER_MAX_HEIGHT, type Scene, type View } from "./scene.ts";

/** Our own size budget for the image, not a GitHub limit: the README is fetched on every page view. */
export const MAX_SVG_BYTES = 150_000;

const WIDTH = 880;
const HEIGHT = 600;
const MARGIN = 16;
const NAME_CHARS = 18;
const LEVELS = 24; // the tower colors are quantized to this many steps of the ramp
const LEGEND_STEPS = 5;
const DELAY_STEP_MS = 50; // the animation delays of the towers are rounded to this
const EMPTY: Record<Theme, Rgb> = { light: [208, 215, 222], dark: [33, 38, 45] };

const FONT = `-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif`;

const fix = (n: number): string => n.toFixed(1);

function css(rules: Record<Theme, string>, delayRules: string): string {
  return `
:root{--fg:#1f2328;--muted:#656d76;--panel:#f6f8fa;--card:#fff;--border:#d0d7de;--plate:#eaeef2;--track:#e6eaee;--accent:#168aad}
@media (prefers-color-scheme:dark){:root{--fg:#e6edf3;--muted:#8b949e;--panel:#161b22;--card:#0d1117;--border:#30363d;--plate:#161b22;--track:#21262d;--accent:#76c893}}
text{font-family:${FONT};fill:var(--fg)}
.muted{fill:var(--muted)}
.panel{fill:var(--panel);stroke:var(--border)}
.card{fill:var(--card);stroke:var(--border)}
.title{font-size:13px;font-weight:650}
.big{font-size:30px;font-weight:700;fill:var(--accent)}
.unit{font-size:13px;font-weight:600;fill:var(--accent)}
.label{font-size:12px;font-weight:650}
.sub{font-size:10px;fill:var(--muted)}
.plate{fill:var(--plate);stroke:var(--border)}
.lname{font-size:11.5px}
.lamt{font-size:11px;fill:var(--muted)}
.track{fill:var(--track)}
.scale{font-size:13px;fill:var(--muted)}
.hint{font-size:11px;fill:var(--muted)}
.g0,.g1,.g2{stop-color:#168aad}
.g0{stop-opacity:.34}.g1{stop-opacity:.16}.g2{stop-opacity:0}
${rules.light}
@media (prefers-color-scheme:dark){.g0,.g1,.g2{stop-color:#34a0a4}.g0{stop-opacity:.24}.g1{stop-opacity:.09}${rules.dark}}
.b{animation:loop ${loopMs(README_LOOP)}ms linear both}
${delayRules}
@keyframes loop{${loopKeyframes(README_LOOP)}}
@media (prefers-reduced-motion:reduce){.b{animation:none}}
`.replace(/\n/g, "");
}

/** Rough text widths, for laying out the columns of a card: the real font is not known when the image is built. */
const textWidth = (text: string, fontSize: number, factor = 0.56): number => text.length * fontSize * factor;

const CARD_PAD = 18;
const COLUMN_GAP = 26;
const CARD_HEIGHT = 112;
/** How much room the towers keep to a card, in picture units. */
const CARD_CLEARANCE = 6;

/** One card: a title and a row of statistics (number, optional unit, name, optional date line). Returns the markup and its width. */
function card(group: StatGroup, right: number, y: number): { markup: string; width: number; height: number } {
  const columns = group.items.map((item) => ({
    item,
    width: Math.max(textWidth(item.value, 30, 0.6) + (item.unit ? textWidth(item.unit, 13) + 5 : 0), textWidth(item.name, 12, 0.6), textWidth(item.sub, 10, 0.52)),
  }));
  const inner = columns.reduce((sum, c) => sum + c.width, 0) + COLUMN_GAP * (columns.length - 1);
  const width = Math.max(Math.ceil(inner + 2 * CARD_PAD), textWidth(group.title, 13, 0.62) + 2 * CARD_PAD);
  const x = right - width;
  let cx = x + CARD_PAD;
  let markup = `<rect class="card" x="${fix(x)}" y="${y}" width="${width}" height="${CARD_HEIGHT}" rx="12"/><text class="title" x="${fix(cx)}" y="${y + 26}">${escapeXml(group.title)}</text>`;
  for (const { item, width: w } of columns) {
    markup += `<text class="big" x="${fix(cx)}" y="${y + 62}">${escapeXml(item.value)}`;
    if (item.unit) markup += `<tspan class="unit" dx="5">${escapeXml(item.unit)}</tspan>`;
    markup += `</text><text class="label" x="${fix(cx)}" y="${y + 80}">${escapeXml(item.name)}</text>`;
    if (item.sub) markup += `<text class="sub" x="${fix(cx)}" y="${y + 95}">${escapeXml(item.sub)}</text>`;
    cx += w + COLUMN_GAP;
  }
  return { markup, width, height: CARD_HEIGHT };
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function renderReadmeSvg(data: ContributionData): string {
  const rangeDays = daysInRange(data.days, data.activityRange.from, data.activityRange.to);
  const cells = layoutCells(rangeDays);
  const peak = peakCount(rangeDays);

  // The cards in the upper right (contributions, and the runs under them) are laid out first: the towers must keep clear of them.
  const groups = statGroups(data, rangeDays);
  let cardsMarkup = "";
  const cardBoxes: Box[] = [];
  let y = MARGIN;
  for (const group of groups) {
    const c = card(group, WIDTH - MARGIN, y);
    cardsMarkup += c.markup;
    cardBoxes.push({ left: WIDTH - MARGIN - c.width, top: y, right: WIDTH - MARGIN, bottom: y + c.height });
    y += c.height + 10;
  }

  // Fit the scene into the picture the way the page does: measure it, add the room for the cards and the key, scale to fit.
  // The towers are as tall as they may be without reaching a card; lowering them changes the fit, so it is repeated a few times.
  const level = (count: number): number => Math.round(rampPosition(count, peak) * (LEVELS - 1));
  const { sides, top, bottom } = PAGE_PADDING;
  let maxHeight = TOWER_MAX_HEIGHT;
  let k = 1;
  let view: View = PAGE_VIEW;
  let scene: Scene = buildScene(cells, view, () => EMPTY.light, maxHeight);
  let tx = 0;
  let ty = 0;
  for (let pass = 0; pass < 6; pass++) {
    const probe = buildScene(cells, PAGE_VIEW, () => EMPTY.light, maxHeight).bounds;
    k = Math.min(WIDTH / (probe.maxX - probe.minX + 2 * sides), HEIGHT / (probe.maxY - probe.minY + top + bottom));
    view = { ...PAGE_VIEW, scale: PAGE_VIEW.scale * k };
    scene = buildScene(cells, view, () => EMPTY.light, maxHeight);
    tx = WIDTH / 2 - (scene.bounds.minX + scene.bounds.maxX) / 2;
    ty = top * k - scene.bounds.minY;
    const cardsInScene = cardBoxes.map((b) => ({ left: b.left - tx, right: b.right - tx, top: b.top - ty, bottom: b.bottom - ty }));
    const allowed = fitMaxHeight(scene, cells, view, cardsInScene, CARD_CLEARANCE);
    if (allowed >= maxHeight - 0.02) break;
    maxHeight = allowed;
  }
  const flat: Scene = buildScene(cells.map((c) => ({ ...c, count: 0 })), view, () => EMPTY.light); // a flat tile for every day

  // One CSS rule per (level, face) and theme; the face light is the same for every box, so it is read from the scene.
  // Two layers: a flat grey tile for every day (always there, so the empty calendar shows while the towers are away), and
  // the towers of the days with contributions on top, each with its own animation delay.
  const lights = new Map<number, number>();
  const usedLevels = new Set<number>();
  const counts = cells.map((c) => c.count);
  const delays = loopDelays(counts, README_LOOP);
  const faceMarkup = (faces: Scene["boxes"][number]["faces"], prefix: string): string =>
    faces
      .map((f) => {
        lights.set(f.kind, f.light);
        return `<polygon class="${prefix}${f.kind}" points="${f.points}"/>`;
      })
      .join("");
  // Under a tower only the top of its tile is drawn: the sides are hidden by the tower and would only add bytes.
  const tiles = flat.boxes.map((box) => `<g>${faceMarkup(box.faces.filter((f) => f.kind === 0 || (counts[box.index] ?? 0) === 0), "e")}</g>`).join("");
  // The delays are rounded to a few dozen steps and shared through classes, so that a tower costs a class name, not a style attribute.
  const delaySteps = new Set<number>();
  const stepOf = (ms: number): number => Math.round(-ms / DELAY_STEP_MS);
  const towers = scene.boxes
    .filter((box) => (counts[box.index] ?? 0) > 0)
    .map((box) => {
      const lv = level(counts[box.index] ?? 0);
      usedLevels.add(lv);
      const step = stepOf(delays[box.index] ?? 0);
      delaySteps.add(step);
      return `<g class="b l${lv} d${step}">${faceMarkup(box.faces, "k")}</g>`;
    })
    .join("");
  const rulesFor = (theme: Theme): string => {
    const empty = [...lights].map(([kind, light]) => `.e${kind}{fill:${toHex(shade(EMPTY[theme], light))}}`).join("");
    const heat = [...usedLevels]
      .sort((a, b) => a - b)
      .flatMap((lv) => [...lights].map(([kind, light]) => `.l${lv} .k${kind}{fill:${toHex(shade(rampAt(theme, lv / (LEVELS - 1)), light))}}`))
      .join("");
    const steps = Array.from({ length: LEGEND_STEPS }, (_, i) => `.s${i}{fill:${toHex(rampAt(theme, i / (LEGEND_STEPS - 1)))}}`).join("");
    return empty + heat + steps;
  };
  const delayRules = [...delaySteps].sort((a, b) => a - b).map((step) => `.d${step}{animation-delay:${-step * DELAY_STEP_MS}ms}`).join("");
  const styles = css({ light: rulesFor("light"), dark: rulesFor("dark") }, delayRules);

  // Languages in the lower left, the same list as on the page: a swatch, the name, the estimated commits and a bar in the language color whose length is the row's share of all contributions.
  // Up to nine languages by name and "Other activity" last; the smaller languages are added to it.
  const languages = estimateLanguages(data.repositories, data.days, data.activityRange);
  const listed = listedLanguages(languages).filter((l) => l.commits > 0);
  const shares = barShares(listed); // each bar is the row's share of all contributions, like on the page
  const LANG_W = 200;
  const rowHeight = 25;
  const noteRows = hasNamedLanguage(listed) ? 0 : 1; // the note takes the place of one row above the list
  const rows = Math.max(1, noteRows + listed.length);
  const panelH = 44 + rows * rowHeight + 4;
  const panelX = MARGIN;
  const panelY = HEIGHT - MARGIN - panelH;
  let languageBlock =
    `<rect class="card" x="${panelX}" y="${panelY}" width="${LANG_W + 2 * 16}" height="${panelH}" rx="12"/>` +
    `<text class="title" x="${panelX + 16}" y="${panelY + 26}">Languages</text>`;
  if (noteRows > 0) {
    languageBlock += `<text class="lname muted" x="${panelX + 16}" y="${panelY + 50}">${escapeXml(NO_LANGUAGE_NOTE)}</text>`;
  }
  languageBlock += listed
    .map((language, i) => {
      const ry = panelY + 50 + (noteRows + i) * rowHeight;
      return (
        `<rect x="${panelX + 16}" y="${ry - 9}" width="9" height="9" rx="2" fill="${language.color}"/>` +
        `<text class="lname" x="${panelX + 31}" y="${ry}">${escapeXml(truncate(language.name, NAME_CHARS))}</text>` +
        `<text class="lamt" text-anchor="end" x="${panelX + 16 + LANG_W}" y="${ry}">${languageAmount(language)}</text>` +
        `<rect class="track" x="${panelX + 16}" y="${ry + 4}" width="${LANG_W}" height="3" rx="1.5"/>` +
        `<rect x="${panelX + 16}" y="${ry + 4}" width="${fix((shares[i] ?? 0) * LANG_W)}" height="3" rx="1.5" fill="${language.color}"/>`
      );
    })
    .join("");

  // Color key in the lower right (five steps, the quietest and the busiest day at the ends), and the hint to the interactive page
  const keyY = HEIGHT - MARGIN - 16;
  const top1 = Math.max(peak, 1);
  const stepW = 14;
  const keyRight = WIDTH - MARGIN;
  const peakLabel = String(top1);
  const peakW = textWidth(peakLabel, 13, 0.6);
  const squaresX = keyRight - peakW - 6 - (LEGEND_STEPS * stepW + (LEGEND_STEPS - 1) * 3);
  const keyMarkup =
    `<text class="scale" text-anchor="end" x="${fix(squaresX - 6)}" y="${keyY + 12}">1</text>` +
    Array.from({ length: LEGEND_STEPS }, (_, i) => `<rect class="s${i}" x="${fix(squaresX + i * (stepW + 3))}" y="${keyY}" width="${stepW}" height="${stepW}" rx="3"/>`).join("") +
    `<text class="scale" x="${fix(keyRight - peakW)}" y="${keyY + 12}">${peakLabel}</text>` +
    // A hint only: a link inside an image does nothing in a README, so the README wraps the whole picture in the link.
    `<text class="hint" text-anchor="middle" x="${WIDTH / 2}" y="${HEIGHT - MARGIN - 2}">Interactive version →</text>`;

  const description = `${data.recent.total} contributions in the last 12 months, ${groups[0]?.items[2]?.value ?? "0"} active days, longest run ${groups[1]?.items[0]?.value ?? "0"} days.`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="${escapeXml(description)}">` +
    `<title>Contribution calendar</title><desc>${escapeXml(description)}</desc>` +
    `<style>${styles}</style>` +
    `<rect class="panel" x="0.5" y="0.5" width="${WIDTH - 1}" height="${HEIGHT - 1}" rx="12"/>` +
    // The soft glow of the palette color behind the calendar, like the page's; the stop colors are CSS, one set per theme.
    `<defs><radialGradient id="glow" cx="0.5" cy="0.5" r="0.64"><stop class="g0" offset="0"/><stop class="g1" offset="0.45"/><stop class="g2" offset="0.82"/></radialGradient></defs>` +
    `<rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${HEIGHT - 1}" rx="12" fill="url(#glow)"/>` +
    `<g transform="translate(${fix(tx)},${fix(ty)})"><polygon class="plate" points="${scene.plate}"/>${tiles}${towers}</g>` +
    cardsMarkup +
    languageBlock +
    keyMarkup +
    `</svg>`
  );
}
