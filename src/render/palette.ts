// Colors for the towers, one sequential ramp per theme: the more contributions, the further along the ramp.
// A single ordered ramp (instead of green-yellow-red) reads as "more", not "good or bad", and keeps the steps
// apart for color-blind viewers. On a light page the busiest days are the darkest; on a dark page they are the
// brightest, because the page itself is dark. Pure arithmetic: runs in Node and in the browser.

import { parseHex, type Rgb } from "./color.ts";

export type Theme = "light" | "dark";

/** From the quietest day to the busiest one. The light ramp runs lime to deep blue, the dark one the other way round in brightness. */
const STOPS: Record<Theme, string[]> = {
  light: ["#b5e48c", "#76c893", "#34a0a4", "#168aad", "#1a759f", "#184e77"],
  dark: ["#1a759f", "#168aad", "#34a0a4", "#52b69a", "#99d98c", "#d9ed92"],
};

/** The color of numbers and accents that belong with the ramp (a step in the middle of it that reads well on the page). */
export const ACCENT: Record<Theme, string> = { light: "#168aad", dark: "#76c893" };

/** Position on the ramp, 0..1: the square root keeps ordinary days apart instead of squeezing them into the first steps. */
export function rampPosition(count: number, peak: number): number {
  return peak > 0 ? Math.sqrt(Math.min(1, Math.max(0, count / peak))) : 0;
}

/** The color at a position on the ramp, 0..1. */
export function rampAt(theme: Theme, position: number): Rgb {
  const stops = STOPS[theme].map(parseHex);
  const x = Math.min(1, Math.max(0, position)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  const a = stops[i]!;
  const b = stops[i + 1]!;
  return [0, 1, 2].map((k) => Math.round(a[k]! + (b[k]! - a[k]!) * f)) as Rgb;
}

export function rampColor(theme: Theme, count: number, peak: number): Rgb {
  return rampAt(theme, rampPosition(count, peak));
}
