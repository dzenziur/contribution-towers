// What is highlighted on the calendar and what the day card shows, as plain data. The page keeps one `Selection`
// and asks `viewOf` what to draw, so the rules (what a click does, which card wins) are testable without a browser.
// A day is the index of a cell in the calendar's date-ordered list.

/** A period of days behind a summary card; "day" is one particular day (it opens that day's card), "run" a run of days. */
export interface Period {
  name: string;
  label: string;
  /** Inclusive "YYYY-MM-DD" bounds. */
  from: string;
  to: string;
  kind: "day" | "run";
}

export interface Selection {
  /** The day under the pointer. */
  hovered: number | null;
  /** The day the keyboard is on. */
  cursor: number | null;
  /** The day that was clicked: kept until it is clicked again. */
  pinned: number | null;
  /** The summary card under the pointer or focused: its days are highlighted. */
  hoveredPeriod: Period | null;
  /** The run card that was clicked: kept like a pinned day. */
  pinnedPeriod: Period | null;
}

export const NO_SELECTION: Selection = { hovered: null, cursor: null, pinned: null, hoveredPeriod: null, pinnedPeriod: null };

type Dated = { date: string };

/** The indexes of the days inside a period. */
export const periodCells = (cells: Dated[], p: Period): number[] => cells.flatMap((c, i) => (c.date >= p.from && c.date <= p.to ? [i] : []));

/** Whether a summary card is the selected one: its day is the pinned day, or its run is the pinned run. */
export function isSelected(sel: Selection, cells: Dated[], p: Period): boolean {
  return p.kind === "day" ? sel.pinned !== null && cells[sel.pinned]?.date === p.from : sel.pinnedPeriod === p;
}

/** A click on a day pins it; on the pinned day or on the floor (`null`) it clears the pin. A run is never pinned together with a day. */
export function pinDay(sel: Selection, index: number | null): Selection {
  return { ...sel, pinned: index === null || index === sel.pinned ? null : index, pinnedPeriod: null };
}

/** A click on a summary card. A card whose days are outside the calendar does nothing. */
export function pinPeriod(sel: Selection, cells: Dated[], p: Period): Selection {
  const inside = periodCells(cells, p);
  if (inside.length === 0) return sel;
  if (p.kind === "day") return pinDay(sel, inside[0] as number);
  return { ...sel, pinned: null, pinnedPeriod: sel.pinnedPeriod === p ? null : p };
}

export const clearPins = (sel: Selection): Selection => ({ ...sel, pinned: null, pinnedPeriod: null });

/**
 * The day the cursor goes to for a navigation key: left and right move by a day, up and down by a week, Home and End go to
 * the first and the last day. Returns `undefined` for any other key, or when there are no days.
 */
export function moveCursor(current: number | null, key: string, count: number): number | undefined {
  if (count <= 0) return undefined;
  const last = count - 1;
  const from = current ?? last;
  const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
  if (key === "Home") return 0;
  if (key === "End") return last;
  const by = step[key];
  return by === undefined ? undefined : Math.min(last, Math.max(0, from + by));
}

/** What the day card shows. */
export type Card =
  | { kind: "none" }
  | { kind: "day"; index: number; pinned: boolean }
  | { kind: "period"; period: Period; cells: number[]; pinned: boolean };

export interface SelectionView {
  /** Days to draw on top with an outline because of the pointer or the keyboard (never the pinned ones, they have their own). */
  hover: number[];
  /** Days to draw on top with an outline because they are selected. */
  pin: number[];
  /** Whether the other days fade. */
  dimmed: boolean;
  card: Card;
}

/**
 * What to show for a selection. The card follows the pointer on a summary card, then the pointer or the keyboard on a day,
 * then the pinned day, then the pinned run. A summary card that is already selected shows its selection, not a hover preview.
 */
export function viewOf(sel: Selection, cells: Dated[]): SelectionView {
  const preview = sel.hoveredPeriod !== null && !isSelected(sel, cells, sel.hoveredPeriod) ? sel.hoveredPeriod : null;
  const previewCells = preview === null ? [] : periodCells(cells, preview);
  const runCells = sel.pinnedPeriod === null ? [] : periodCells(cells, sel.pinnedPeriod);
  const pin = sel.pinned !== null ? [sel.pinned] : runCells;
  const day = sel.hovered ?? sel.cursor;
  const hover = previewCells.length > 0 ? previewCells : day !== null ? [day] : [];

  let card: Card = { kind: "none" };
  if (preview !== null && previewCells.length > 0) card = { kind: "period", period: preview, cells: previewCells, pinned: false };
  else if (day !== null && cells[day] !== undefined) card = { kind: "day", index: day, pinned: day === sel.pinned };
  else if (sel.pinned !== null && cells[sel.pinned] !== undefined) card = { kind: "day", index: sel.pinned, pinned: true };
  else if (sel.pinnedPeriod !== null && runCells.length > 0) card = { kind: "period", period: sel.pinnedPeriod, cells: runCells, pinned: true };

  return { hover: hover.filter((i) => !pin.includes(i)), pin, dimmed: hover.length > 0 || pin.length > 0, card };
}

/** Which of the foldable groups (the number groups and the languages) hold something that is selected. */
export interface FoldState {
  contributions: boolean;
  runs: boolean;
  languages: boolean;
}

/**
 * On phones the groups are folded into small buttons. A group counts as active while something chosen in it is selected:
 * the busiest day (it is a day, so it is the pinned day), a run, or a language.
 */
export function activeFolds(sel: Selection, cells: Dated[], periods: Period[], languageSelected: boolean): FoldState {
  const day = periods.find((p) => p.kind === "day");
  return {
    contributions: day !== undefined && isSelected(sel, cells, day),
    runs: sel.pinnedPeriod !== null,
    languages: languageSelected,
  };
}

/** A group opens when something in it becomes selected and folds again when that is cleared; otherwise it is left as it is. */
export function foldAction(wasActive: boolean, isActive: boolean): "open" | "close" | null {
  if (wasActive === isActive) return null;
  return isActive ? "open" : "close";
}
