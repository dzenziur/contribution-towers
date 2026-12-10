// The image for a profile README: one self-contained animated SVG with the 3D calendar, summary cards,
// the language list and the radar. Pure: data in, string out.
//
// What a README image can do (checked on 2026-12-10 against a real repository, see BRIEF.md): CSS animations
// and prefers-color-scheme work; hover, scripts and links inside the SVG do not. So this picture is static
// except for a short rise-in animation; the interactive page is a separate output (src/site).

import type { ContributionData } from "../core/data.ts";
import { estimateLanguages } from "../core/languages.ts";
import { activeDayCount, daysInRange, peakCount, radarAxes } from "../core/stats.ts";
import { streaks } from "../core/streaks.ts";
import { heatColor, shade, toHex, type Rgb } from "./color.ts";
import { escapeXml } from "./escape.ts";
import { radarMarkup } from "./radar.ts";
import { buildScene, DEFAULT_VIEW, layoutCells, type Scene } from "./scene.ts";

/** Our own size budget for the image, not a GitHub limit: the README is fetched on every page view. */
export const MAX_SVG_BYTES = 150_000;

const WIDTH = 880;
const HEIGHT = 350;
const COLUMN = 180;
const MARGIN = 16;
const STAGE = { x: MARGIN + COLUMN + 10, y: MARGIN, w: WIDTH - 2 * (MARGIN + COLUMN + 10), h: HEIGHT - 2 * MARGIN };
const MAX_LANGUAGE_ROWS = 7;
const EMPTY_LIGHT: Rgb = [208, 215, 222];
const EMPTY_DARK: Rgb = [33, 38, 45];

const FONT = `-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif`;

const fix = (n: number): string => n.toFixed(1);

function css(emptyRules: string, weeks: number): string {
  const delays = Array.from({ length: weeks }, (_, w) => `.w${w}{animation-delay:${w * 14}ms}`).join("");
  return `
:root{--fg:#1f2328;--muted:#656d76;--card:#f6f8fa;--border:#d0d7de;--plate:#eaeef2;--ring:#d0d7de;--accent:#2da44e;--track:#e6eaee}
@media (prefers-color-scheme:dark){:root{--fg:#e6edf3;--muted:#8b949e;--card:#161b22;--border:#30363d;--plate:#161b22;--ring:#30363d;--accent:#3fb950;--track:#21262d}}
text{font-family:${FONT};fill:var(--fg)}
.muted{fill:var(--muted)}
.card{fill:var(--card);stroke:var(--border)}
.num{font-size:26px;font-weight:600}
.cname{font-size:13px;font-weight:600}
.sub{font-size:11px}
.h{font-size:12px;font-weight:600}
.plate{fill:var(--plate)}
.mlabel{font-size:10px;fill:var(--muted)}
.rring,.rline{fill:none;stroke:var(--ring)}
.rarea{fill:var(--accent);fill-opacity:.25;stroke:var(--accent);stroke-width:1.5}
.rdot{fill:var(--accent)}
.rlabel{font-size:11px;fill:var(--muted)}
.rcount{fill:var(--fg);font-weight:600}
.lname{font-size:12px}
.lamount{font-size:11px;fill:var(--muted)}
.track{fill:var(--track)}
${emptyRules}
.b{animation:rise .5s ease-out both}
${delays}
@keyframes rise{from{opacity:0;transform:translateY(10px)}}
@media (prefers-reduced-motion:reduce){.b{animation:none}}
`.replace(/\n/g, "");
}

function card(x: number, y: number, number: string, name: string, sub: string): string {
  return (
    `<rect class="card" x="${x}" y="${y}" width="${COLUMN}" height="72" rx="8"/>` +
    `<text class="num" x="${x + 14}" y="${y + 31}">${escapeXml(number)}</text>` +
    `<text class="cname" x="${x + 14}" y="${y + 48}">${escapeXml(name)}</text>` +
    `<text class="sub muted" x="${x + 14}" y="${y + 63}">${escapeXml(sub)}</text>`
  );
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
  const scale = DEFAULT_VIEW.scale * Math.min(STAGE.w / probeW, (STAGE.h - 22) / probeH);
  const scene = buildScene(cells, { ...DEFAULT_VIEW, scale }, colorOf);
  const { minX, maxX, minY, maxY } = scene.bounds;
  const tx = STAGE.x + STAGE.w / 2 - (minX + maxX) / 2;
  const ty = STAGE.y + (STAGE.h - 22) / 2 - (minY + maxY) / 2;

  const { markup: boxes, lights } = sceneMarkup(scene, cells.map((c) => c.count), cells.map((c) => c.week));
  const emptyRules = [...lights.entries()]
    .map(([kind, light]) => `.e${kind}{fill:${toHex(shade(EMPTY_LIGHT, light))}}`)
    .join("");
  const emptyRulesDark = [...lights.entries()]
    .map(([kind, light]) => `.e${kind}{fill:${toHex(shade(EMPTY_DARK, light))}}`)
    .join("");
  const weeks = cells.reduce((max, c) => Math.max(max, c.week + 1), 0);
  const styles = css(`${emptyRules}@media (prefers-color-scheme:dark){${emptyRulesDark}}`, weeks);

  const labels =
    scene.labels.map((l) => `<text class="mlabel" text-anchor="middle" x="${fix(l.x)}" y="${fix(l.y)}">${escapeXml(l.text)}</text>`).join("") +
    scene.weekdayLabels.map((l) => `<text class="mlabel" text-anchor="end" x="${fix(l.x)}" y="${fix(l.y)}">${escapeXml(l.text)}</text>`).join("");

  // Cards
  const run = streaks(data.days, today);
  const active = activeDayCount(rangeDays);
  const cardsX = MARGIN;
  const cardList = [
    card(cardsX, MARGIN, String(data.recent.total), "Contributions", "last 12 months"),
    card(cardsX, MARGIN + 80, String(active), "Active days", `of ${rangeDays.length}`),
    card(cardsX, MARGIN + 160, String(run.current.length), "Current streak", run.current.end ? `ends ${run.current.end}` : "no activity today"),
    card(cardsX, MARGIN + 240, String(run.longest.length), "Longest streak", run.longest.start ? `${run.longest.start} to ${run.longest.end}` : "no activity yet"),
  ].join("");

  // Languages
  const languages = estimateLanguages(data.repositories, data.days, data.activityRange);
  const listed = languages.filter((l) => l.commits > 0.5).slice(0, MAX_LANGUAGE_ROWS);
  const maxCommits = Math.max(1, ...listed.map((l) => l.commits));
  const langX = WIDTH - MARGIN - COLUMN;
  const rows = listed
    .map((l, i) => {
      const y = MARGIN + 34 + i * 42;
      const count = Math.round(l.commits);
      const amount = l.other ? `${count} contribution${count === 1 ? "" : "s"}` : `~${count} commit${count === 1 ? "" : "s"}`;
      return (
        `<rect x="${langX}" y="${y - 10}" width="10" height="10" rx="2" fill="${escapeXml(l.color)}"/>` +
        `<text class="lname" x="${langX + 16}" y="${y}">${escapeXml(l.name)}</text>` +
        `<text class="lamount" text-anchor="end" x="${langX + COLUMN}" y="${y}">${amount}</text>` +
        `<rect class="track" x="${langX}" y="${y + 7}" width="${COLUMN}" height="5" rx="2.5"/>` +
        `<rect x="${langX}" y="${y + 7}" width="${fix((l.commits / maxCommits) * COLUMN)}" height="5" rx="2.5" fill="${escapeXml(l.color)}"/>`
      );
    })
    .join("");
  const langBlock = `<text class="h" x="${langX}" y="${MARGIN + 10}">Languages</text>${rows}` +
    `<text class="sub muted" x="${langX}" y="${HEIGHT - MARGIN}">Estimated from language shares</text>`;

  // Radar in the upper right corner of the stage, and the color legend under the scene
  const radarScale = 0.62;
  const radar = `<g transform="translate(${STAGE.x + STAGE.w - 108},${STAGE.y + 70}) scale(${radarScale})">${radarMarkup(radarAxes(data.recent))}</g>`;
  const legendY = STAGE.y + STAGE.h - 8;
  const legendX = STAGE.x + STAGE.w / 2 - 110;
  const stops = Array.from({ length: 8 }, (_, i) => {
    const count = 1 + ((Math.max(peak, 1) - 1) * i) / 7;
    return `<stop offset="${fix((i / 7) * 100)}%" stop-color="${toHex(heatColor(count, peak))}"/>`;
  }).join("");
  const legend =
    `<defs><linearGradient id="heat">${stops}</linearGradient></defs>` +
    `<text class="sub muted" x="${legendX}" y="${legendY}">1</text>` +
    `<rect x="${legendX + 14}" y="${legendY - 9}" width="90" height="9" rx="4" fill="url(#heat)"/>` +
    `<text class="sub muted" x="${legendX + 112}" y="${legendY}">${peak} contributions a day</text>`;

  const description = `${data.recent.total} contributions in the last 12 months, ${active} active days, longest streak ${run.longest.length} days.`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="${escapeXml(description)}">` +
    `<title>Contribution calendar</title><desc>${escapeXml(description)}</desc>` +
    `<style>${styles}</style>` +
    cardList +
    `<g transform="translate(${fix(tx)},${fix(ty)})"><polygon class="plate" points="${scene.plate}"/>${boxes}${labels}</g>` +
    radar +
    legend +
    langBlock +
    `</svg>`
  );
}
