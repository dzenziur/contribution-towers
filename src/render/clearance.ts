// How tall the towers of a year may be so that none of them reaches a card or rises out of the picture.
// Pure geometry on the output of buildScene, so the same rule serves the README image (cards at known places) and the
// page (the cards are measured in the browser). The tower heights stay in proportion: only the maximum is lowered.

import { towerShare, TOWER_MAX_HEIGHT, TOWER_MIN_HEIGHT, type Cell, type Scene, type View } from "./scene.ts";

/** A rectangle in the units of the scene's points (y grows downward). */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** How far above the far corner of the calendar a tower may rise, in grid cells: a busy day at the start of the year must not leave the picture. */
export const TOP_ROOM_CELLS = 7;
/** The maximum is never lowered below this, so a crowded corner cannot flatten the whole year. */
export const MIN_FIT_HEIGHT = 4;

/**
 * The largest maximum tower height (at most `TOWER_MAX_HEIGHT`) for which no tower rises into an obstacle from below
 * or past the room above the calendar. `margin` is the gap to keep, in the units of the scene.
 * A tower is only held back by an obstacle it stands below; one that already stands inside a card cannot be helped by lowering.
 */
export function fitMaxHeight(scene: Scene, cells: Cell[], view: View, obstacles: Box[], margin: number): number {
  const rise = Math.cos(view.elev) * view.scale; // how many units one grid cell of height takes on the screen
  const peak = cells.reduce((m, c) => Math.max(m, c.count), 0);
  if (rise <= 0 || scene.boxes.length === 0) return TOWER_MAX_HEIGHT;
  const farthest = scene.boxes.reduce((m, b) => Math.min(m, b.foot), Infinity);
  const ceiling: Box = { left: -Infinity, right: Infinity, top: -Infinity, bottom: farthest - TOP_ROOM_CELLS * rise };
  let best = TOWER_MAX_HEIGHT;
  for (const box of scene.boxes) {
    const count = cells[box.index]?.count ?? 0;
    if (count <= 0) continue;
    const share = towerShare(count, peak);
    for (const o of [ceiling, ...obstacles]) {
      const overlaps = box.right > o.left - margin && box.left < o.right + margin;
      if (!overlaps || box.foot <= o.bottom) continue;
      const room = (box.foot - (o.bottom + margin)) / rise; // grid cells this tower may rise before it meets the obstacle
      if (room < TOWER_MIN_HEIGHT) continue; // it stands at the edge of the obstacle: even the lowest tower would not fit, so lowering the rest does not help
      best = Math.min(best, room / share);
    }
  }
  return Math.max(MIN_FIT_HEIGHT, best);
}
