// The words of the day card and the labels for screen readers: which languages a day had, how many contributions,
// the date. Pure functions, so the interactive page and the tests use the same code.

import { formatDate } from "../core/dates.ts";
import type { LanguageUsage } from "../core/languages.ts";
import { escapeXml } from "./escape.ts";
import type { Cell } from "./scene.ts";

/** Languages named on a day card; the rest are left out. */
export const MAX_DAY_LANGUAGES = 4;

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export interface DayLanguage {
  name: string;
  color: string;
  /** Estimated commits (rounded, at least 1); for "Other activity" the number of contributions. */
  amount: number;
  other: boolean;
}

/**
 * The languages of a day, the biggest share first, then what the calendar counted beyond them ("Other activity":
 * issues, pull requests, private work). A language with less than half a commit on that day is left out.
 */
export function dayLanguages(languages: LanguageUsage[], date: string, max = MAX_DAY_LANGUAGES): DayLanguage[] {
  const named = languages
    .filter((l) => !l.other && (l.days[date] ?? 0) >= 0.5)
    .sort((a, b) => (b.days[date] ?? 0) - (a.days[date] ?? 0))
    .slice(0, max)
    .map((l) => ({ name: l.name, color: l.color, amount: Math.max(1, Math.round(l.days[date] ?? 0)), other: false }));
  const rest = languages.find((l) => l.other);
  const restDay = rest?.days[date] ?? 0;
  return rest !== undefined && restDay > 0
    ? [...named, { name: rest.name, color: rest.color, amount: Math.max(1, Math.round(restDay)), other: true }]
    : named;
}

export const countText = (count: number): string => (count === 0 ? "No contributions" : `${count} contribution${count === 1 ? "" : "s"}`);

/** "Saturday, May 16, 2026". */
export const dateText = (cell: Pick<Cell, "date" | "weekday">): string => `${WEEKDAYS[cell.weekday] ?? ""}, ${formatDate(cell.date, true)}`;

/** The estimated languages have a "~"; the "Other activity" number is an exact count. */
export const amountText = (l: DayLanguage): string => (l.other ? `${l.amount}` : `~${l.amount}`);

/** Plain text for screen readers. */
export function dayLabel(cell: Cell, languages: DayLanguage[]): string {
  const langs = languages.map((l) => `${l.name} ${amountText(l)}`).join(", ");
  return `${dateText(cell)}: ${countText(cell.count)}${langs ? ` (${langs}, estimated)` : ""}`;
}

const PIN_NOTE = `<div class="pin">Selected. Click it again, or press Esc, to clear.</div>`;

/** The day card: the date, the count, and the languages of the day. Names come from GitHub, so they are escaped. */
export function dayCardHtml(cell: Cell, languages: DayLanguage[], isPinned: boolean): string {
  const chips = languages
    .map((l) => `<span class="chip"><i style="background:${l.color}"></i>${escapeXml(l.name)} ${amountText(l)}</span>`)
    .join("");
  const list = chips ? `<div class="dl">${chips}</div>` : "";
  return `<div class="when"><strong>${dateText(cell)}</strong><span class="count">${countText(cell.count)}</span></div>${list}${isPinned ? PIN_NOTE : ""}`;
}

/** The card for a period of days (the busiest day, a run): what it is, and the contributions on those days. */
export function periodCardHtml(name: string, label: string, total: number, isPinned: boolean): string {
  return `<div class="when"><strong>${escapeXml(name)}: ${escapeXml(label)}</strong><span class="count">${total} contribution${total === 1 ? "" : "s"}</span></div>${isPinned ? PIN_NOTE : ""}`;
}
