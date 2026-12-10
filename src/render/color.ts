// Colors as [r, g, b] triples (0..255). Pure arithmetic: runs in Node and in the browser.

export type Rgb = [number, number, number];

const clamp255 = (n: number): number => Math.max(0, Math.min(255, Math.round(n)));

/** Standard HSV to RGB conversion; h, s and v are in 0..1. */
export function hsvToRgb(h: number, s: number, v: number): Rgb {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  const table: Rgb[] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]];
  const [r, g, b] = table[((i % 6) + 6) % 6]!;
  return [clamp255(r * 255), clamp255(g * 255), clamp255(b * 255)];
}

/**
 * Green for a single contribution, through yellow, to red for the busiest day. The square root keeps
 * ordinary days apart from each other instead of squeezing them all into green.
 */
export function heatColor(count: number, peak: number): Rgb {
  const t = peak > 0 ? Math.sqrt(Math.min(1, count / peak)) : 0;
  return hsvToRgb((1 - t) * 0.36, 0.78, 0.92); // hue 0.36 is green, 0 is red
}

/** Multiplies every channel by `factor` (below 1 darkens), staying inside 0..255. */
export function shade(rgb: Rgb, factor: number): Rgb {
  return [clamp255(rgb[0] * factor), clamp255(rgb[1] * factor), clamp255(rgb[2] * factor)];
}

export function toHex(rgb: Rgb): string {
  return "#" + rgb.map((c) => c.toString(16).padStart(2, "0")).join("");
}

/** Parses "#rrggbb" (the leading # is optional). */
export function parseHex(color: string): Rgb {
  const n = parseInt(color.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
