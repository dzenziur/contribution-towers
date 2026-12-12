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
