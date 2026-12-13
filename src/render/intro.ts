// The order of the page's intro animation: the towers (the days with contributions) rise one after another in date
// order, evenly spaced, so every tower has its own moment. Pure, so the order can be tested.

/**
 * The delay in milliseconds of every day, in the order of `counts`, which must be in date order. A day with contributions
 * gets its turn between `startMs` and `startMs + spanMs`; a day without any gets `startMs`, as it does not rise.
 */
export function introDelays(counts: number[], startMs: number, spanMs: number): number[] {
  const towers = counts.filter((c) => c > 0).length;
  const step = spanMs / Math.max(1, towers - 1);
  let rank = 0;
  return counts.map((count) => (count > 0 ? startMs + rank++ * step : startMs));
}

// ---- The loop of the README image ----
// An image in a README cannot run scripts, so its animation is CSS only. Every tower has the same keyframes, which hold
// all the plays one after another, and its own delay, which makes the wave. Each play: the empty calendar, the towers
// rise one after another, they stay, they fade out in the same order. The last play does not fade out, so the animation
// ends on the finished picture and stays still.

export interface LoopTiming {
  /** From the first tower rising to the last one starting to rise. */
  waveMs: number;
  /** How long one tower takes to rise. */
  riseMs: number;
  /** How long the finished picture stays before it fades out. */
  holdMs: number;
  /** How long one tower takes to fade out. */
  fadeMs: number;
  /** How many times the whole play runs; the last one stays. */
  plays: number;
}

export const README_LOOP: LoopTiming = { waveMs: 2000, riseMs: 500, holdMs: 5000, fadeMs: 600, plays: 3 };

/** The part of a play before a tower rises. It is longer than the wave, so the calendar is empty for a moment between two plays. */
export const loopGapMs = (t: LoopTiming): number => t.waveMs + 800;

/** The length of one play, in milliseconds. */
export const playMs = (t: LoopTiming): number => loopGapMs(t) + t.riseMs + t.holdMs + t.fadeMs;

/** The length of the whole animation. */
export const loopMs = (t: LoopTiming): number => playMs(t) * t.plays;

/**
 * The animation delay in milliseconds of every day, in the order of `counts` (date order). It is negative or zero: the animation
 * starts already inside the empty part of the first play, so the first tower rises at once instead of after the wait.
 */
export function loopDelays(counts: number[], t: LoopTiming): number[] {
  return introDelays(counts, 0, t.waveMs).map((offset) => Math.round(offset - loopGapMs(t)));
}

/** The body of the `@keyframes` rule of the loop (the stops, without the rule's name and braces). */
export function loopKeyframes(t: LoopTiming): string {
  const total = loopMs(t);
  const play = playMs(t);
  const gap = loopGapMs(t);
  const at = (ms: number): string => `${Number(((ms / total) * 100).toFixed(3))}%`;
  const hidden = "opacity:0;transform:translateY(10px)";
  const shown = "opacity:1;transform:none";
  const stops: string[] = [`0%{${hidden}}`];
  for (let k = 0; k < t.plays; k++) {
    const start = k * play;
    const last = k === t.plays - 1;
    stops.push(`${at(start + gap)}{${hidden};animation-timing-function:cubic-bezier(.2,.7,.2,1)}`);
    stops.push(`${at(start + gap + t.riseMs)}{${shown}}`);
    if (last) {
      stops.push(`100%{${shown}}`);
    } else {
      stops.push(`${at(start + play - t.fadeMs)}{${shown}}`);
      stops.push(`${at(start + play)}{opacity:0;transform:none}`);
    }
  }
  return stops.join("");
}
