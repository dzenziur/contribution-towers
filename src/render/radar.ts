// The activity radar as SVG markup, centered on (0, 0). The caller wraps it in an <svg> with RADAR_VIEWBOX
// (the interactive page) or in a translated <g> (the README image) and styles the classes:
//   rring (grid rings), rline (spokes), rarea (the filled shape), rdot (data points), rlabel, rcount.

import type { RadarAxis } from "../core/stats.ts";
import { escapeXml } from "./escape.ts";

export const RADAR_RADIUS = 80;
/** Wide enough for the longest label on both sides: "Pull requests 123". */
export const RADAR_VIEWBOX = "-172 -108 344 216";

const fix = (n: number): string => n.toFixed(1);

export function radarMarkup(axes: RadarAxis[]): string {
  const R = RADAR_RADIUS;
  const point = (i: number, r: number): [number, number] => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  };
  const polygon = (radius: (i: number) => number): string =>
    axes.map((_, i) => point(i, radius(i)).map(fix).join(",")).join(" ");

  const rings = [0.25, 0.5, 0.75, 1].map((f) => `<polygon points="${polygon(() => R * f)}" class="rring"/>`);
  const spokes = axes.map((_, i) => {
    const [x, y] = point(i, R);
    return `<line x1="0" y1="0" x2="${fix(x)}" y2="${fix(y)}" class="rline"/>`;
  });
  const shape = `<polygon points="${polygon((i) => R * (axes[i]?.scaled ?? 0))}" class="rarea"/>`;
  const dots = axes.map((a, i) => {
    const [x, y] = point(i, R * a.scaled);
    return `<circle cx="${fix(x)}" cy="${fix(y)}" r="3.5" class="rdot"><title>${escapeXml(a.name)}: ${a.value}</title></circle>`;
  });
  const labels = axes.map((a, i) => {
    const [x, y] = point(i, R + 18);
    const anchor = Math.abs(x) < 6 ? "middle" : x > 0 ? "start" : "end";
    return `<text x="${fix(x)}" y="${fix(y + 4)}" text-anchor="${anchor}" class="rlabel">${escapeXml(a.name)} <tspan class="rcount">${a.value}</tspan></text>`;
  });
  return [...rings, ...spokes, shape, ...dots, ...labels].join("");
}
