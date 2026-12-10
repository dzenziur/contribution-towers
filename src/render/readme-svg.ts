// The image for a profile README: one self-contained animated SVG with the 3D calendar, four key numbers
// and the language list. Pure: data in, string out.
//
// What a README image can do (checked on 2026-12-07 against a real repository, see BRIEF.md): CSS animations
// and prefers-color-scheme work; hover, scripts and links inside the SVG do not. So this picture is static
// except for a short rise-in animation; the interactive page is a separate output (src/site).
//
// Layout (880 x 400): the calendar is the center and fills the width. It runs diagonally from the upper left to
// the lower right, which leaves two empty corners: the upper right holds the languages, the lower left the color
// scale. The four key numbers sit in a strip along the top left.

import type { ContributionData } from "../core/data.ts";
import { estimateLanguages, languageSlices } from "../core/languages.ts";
import { activeDayCount, daysInRange, peakCount } from "../core/stats.ts";
import { streaks } from "../core/streaks.ts";
import { heatColor, shade, toHex, type Rgb } from "./color.ts";
import { escapeXml } from "./escape.ts";
import { buildScene, DEFAULT_VIEW, layoutCells, type Scene } from "./scene.ts";

/** Our own size budget for the image, not a GitHub limit: the README is fetched on every page view. */
export const MAX_SVG_BYTES = 150_000;

const WIDTH = 880;
const HEIGHT = 400;
const MARGIN = 16;
const KPI_HEIGHT = 44;
const STAGE = { x: MARGIN, y: MARGIN + KPI_HEIGHT + 6, w: WIDTH - 2 * MARGIN, h: HEIGHT - (MARGIN + KPI_HEIGHT + 6) - 8 };
const LANG_W = 210;
const LANG_X = WIDTH - MARGIN - LANG_W; // the languages, in the upper right corner
const MAX_LANGUAGE_SLICES = 5;
const NAME_CHARS = 18;
const EMPTY_LIGHT: Rgb = [208, 215, 222];
const EMPTY_DARK: Rgb = [33, 38, 45];

const FONT = `-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif`;

const fix = (n: number): string => n.toFixed(1);

function css(emptyRules: string, weeks: number): string {
  const delays = Array.from({ length: weeks }, (_, w) => `.w${w}{animation-delay:${w * 14}ms}`).join("");
  return `
:root{--fg:#1f2328;--muted:#656d76;--plate:#eaeef2;--track:#e6eaee;--accent:#2da44e}
@media (prefers-color-scheme:dark){:root{--fg:#e6edf3;--muted:#8b949e;--plate:#161b22;--track:#21262d;--accent:#3fb950}}
text{font-family:${FONT};fill:var(--fg)}
.muted{fill:var(--muted)}
.kbar{fill:var(--accent)}
.num{font-size:26px;font-weight:600}
.kname{font-size:12px;fill:var(--muted)}
.h{font-size:12px;font-weight:600}
.plate{fill:var(--plate)}
.mlabel{font-size:10px;fill:var(--muted)}
.lname{font-size:12px}
.lpct{font-size:12px;fill:var(--muted)}
.track{fill:var(--track)}
.scale{font-size:11px;fill:var(--muted)}
${emptyRules}
.b{animation:rise .5s ease-out both}
${delays}
@keyframes rise{from{opacity:0;transform:translateY(10px)}}
@media (prefers-reduced-motion:reduce){.b{animation:none}}
`.replace(/\n/g, "");
}

/** One key number with a thin accent bar on its left. */
function kpi(x: number, value: string, name: string): string {
  return (
    `<rect class="kbar" x="${x}" y="${MARGIN + 2}" width="3" height="${KPI_HEIGHT - 4}" rx="1.5"/>` +
    `<text class="num" x="${x + 12}" y="${MARGIN + 25}">${escapeXml(value)}</text>` +
    `<text class="kname" x="${x + 12}" y="${MARGIN + 41}">${escapeXml(name)}</text>`
  );
}

/** "<1%" for a tiny share, otherwise a whole percent. */
function percentLabel(share: number): string {
  const percent = Math.round(share * 100);
  return percent === 0 ? "<1%" : `${percent}%`;
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function sceneMarkup(scene: Scene, counts: number[], weeks: number[]): { markup: string; lights: Map<number, number> } {
  const lights = new Map<number, number>();
  const parts = scene.boxes.map((box) => {
    const empty = counts[box.index] === 0;
    const faces = box.faces
      .map((f) => {
        if (!lights.has(f.kind)) lights.set(f.kind, f.light);
        return empty ? `<polygon class="e${f.kind}" points="${f.points}"/>` : `<polygon fill="${f.fill}" points="${f.points}"/>`;
      })
      .join("");
    return `<g class="b w${weeks[box.index]}">${faces}</g>`;
  });
  return { markup: parts.join(""), lights };
}

export function renderReadmeSvg(data: ContributionData): string {
  const today = data.generatedAt.slice(0, 10);
  const rangeDays = daysInRange(data.days, data.activityRange.from, data.activityRange.to);
  const cells = layoutCells(rangeDays);
  const peak = peakCount(rangeDays);
  const colorOf = (cell: { count: number }): Rgb => (cell.count === 0 ? EMPTY_LIGHT : heatColor(cell.count, peak));

  // Fit the scene into the stage: build once at a reference scale to measure it, then again at the fitted scale.
  const probe = buildScene(cells, DEFAULT_VIEW, colorOf).bounds;
  const probeW = Math.max(1, probe.maxX - probe.minX);
  const probeH = Math.max(1, probe.maxY - probe.minY);
  const scale = DEFAULT_VIEW.scale * Math.min(STAGE.w / probeW, STAGE.h / probeH);
  const scene = buildScene(cells, { ...DEFAULT_VIEW, scale }, colorOf);
  const { minX, maxX, minY, maxY } = scene.bounds;
  const tx = STAGE.x + STAGE.w / 2 - (minX + maxX) / 2;
  const ty = STAGE.y + STAGE.h / 2 - (minY + maxY) / 2;

  const { markup: boxes, lights } = sceneMarkup(scene, cells.map((c) => c.count), cells.map((c) => c.week));
  const emptyRules = [...lights.entries()].map(([kind, light]) => `.e${kind}{fill:${toHex(shade(EMPTY_LIGHT, light))}}`).join("");
  const emptyRulesDark = [...lights.entries()].map(([kind, light]) => `.e${kind}{fill:${toHex(shade(EMPTY_DARK, light))}}`).join("");
  const weeks = cells.reduce((max, c) => Math.max(max, c.week + 1), 0);
  const styles = css(`${emptyRules}@media (prefers-color-scheme:dark){${emptyRulesDark}}`, weeks);

  const labelText = (anchor: string, l: { text: string; x: number; y: number }): string =>
    `<text class="mlabel" text-anchor="${anchor}" x="${fix(l.x)}" y="${fix(l.y)}">${escapeXml(l.text)}</text>`;
  const labels = scene.labels.map((l) => labelText("middle", l)).join("") + scene.weekdayLabels.map((l) => labelText("end", l)).join("");

  // Key numbers
  const run = streaks(data.days, today);
  const active = activeDayCount(rangeDays);
  const kpis =
    kpi(MARGIN, String(data.recent.total), "Contributions") +
    kpi(MARGIN + 140, String(active), "Active days") +
    kpi(MARGIN + 280, String(run.current.length), "Current streak") +
    kpi(MARGIN + 420, String(run.longest.length), "Longest streak");

  // Color scale in the lower left corner: five steps from the quietest day to the busiest one, with the counts
  const top = Math.max(peak, 1);
  const stepCounts = Array.from({ length: 5 }, (_, i) => Math.round(1 + ((top - 1) * i) / 4));
  const scaleY = STAGE.y + STAGE.h - 4;
  const scaleMarkup =
    `<text class="scale" x="${STAGE.x}" y="${scaleY - 20}">Contributions a day</text>` +
    stepCounts
      .map((count, i) => `<rect x="${STAGE.x + i * 16}" y="${scaleY - 13}" width="13" height="13" rx="2" fill="${toHex(heatColor(count, peak))}"/>`)
      .join("") +
    `<text class="scale" x="${STAGE.x + 5 * 16 + 4}" y="${scaleY - 2}">1 to ${top}</text>` +
    // A hint only: a link inside an image does nothing in a README, so the README wraps the whole picture in the link.
    `<text class="scale" text-anchor="end" x="${STAGE.x + STAGE.w}" y="${scaleY - 2}">Interactive version →</text>`;

  // Languages in the upper right corner: a name, its share and a bar in the language color
  const languages = estimateLanguages(data.repositories, data.days, data.activityRange);
  const slices = languageSlices(languages, MAX_LANGUAGE_SLICES);
  let languageBlock = `<text class="h" x="${LANG_X}" y="${MARGIN + 12}">Languages <tspan class="muted" font-weight="400">estimated</tspan></text>`;
  if (slices.length === 0) {
    languageBlock += `<text class="lname muted" x="${LANG_X}" y="${MARGIN + 36}">No language data</text>`;
  } else {
    languageBlock += slices
      .map((slice, i) => {
        const y = MARGIN + 38 + i * 26;
        return (
          `<text class="lname" x="${LANG_X}" y="${y}">${escapeXml(truncate(slice.name, NAME_CHARS))}</text>` +
          `<text class="lpct" text-anchor="end" x="${LANG_X + LANG_W}" y="${y}">${percentLabel(slice.share)}</text>` +
          `<rect class="track" x="${LANG_X}" y="${y + 5}" width="${LANG_W}" height="4" rx="2"/>` +
          `<rect x="${LANG_X}" y="${y + 5}" width="${fix(Math.max(3, slice.share * LANG_W))}" height="4" rx="2" fill="${slice.color}"/>`
        );
      })
      .join("");
  }

  const description = `${data.recent.total} contributions in the last 12 months, ${active} active days, longest streak ${run.longest.length} days.`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="${escapeXml(description)}">` +
    `<title>Contribution calendar</title><desc>${escapeXml(description)}</desc>` +
    `<style>${styles}</style>` +
    kpis +
    `<g transform="translate(${fix(tx)},${fix(ty)})"><polygon class="plate" points="${scene.plate}"/>${boxes}${labels}</g>` +
    scaleMarkup +
    languageBlock +
    `</svg>`
  );
}
