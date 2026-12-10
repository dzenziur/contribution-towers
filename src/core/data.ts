// The shape of data.json: everything the renderers need, and nothing more.
// Pure types, no Node or DOM APIs, so the same file can be imported by the browser code later.
// Bump DATA_VERSION whenever a field changes in a way that old readers cannot handle.

export const DATA_VERSION = 1;

/** One calendar day with the number of contributions GitHub counted for it. `date` is "YYYY-MM-DD". */
export interface DayCount {
  date: string;
  count: number;
}

/** Activity counts for a period, as GitHub reports them for that period. */
export interface Totals {
  /** Everything in the contribution calendar, including private activity shown as anonymous counts. */
  total: number;
  commits: number;
  issues: number;
  pullRequests: number;
  reviews: number;
  /** Repositories the user created. */
  repositories: number;
  /** Contributions to private repositories that GitHub reports only as a number. */
  restricted: number;
}

/** Totals for one calendar year. */
export interface YearTotals extends Totals {
  year: number;
}

export interface LanguageShare {
  name: string;
  /** Hex color such as "#3178c6", as GitHub reports it; null when GitHub has none. */
  color: string | null;
  /** Bytes of code in the repository. */
  size: number;
}

export interface RepositoryActivity {
  /** "owner/name". Null for private repositories: this file may be published, so their names are dropped. */
  name: string | null;
  isPrivate: boolean;
  isFork: boolean;
  /** Sum of all language sizes in the repository, including languages beyond the ones listed. */
  languageTotalSize: number;
  languages: LanguageShare[];
  /** Commits per day in the activity range, ascending by date. */
  commitDays: DayCount[];
}

export interface ContributionData {
  version: typeof DATA_VERSION;
  login: string;
  /** ISO 8601 timestamp of the fetch. */
  generatedAt: string;
  /** One entry per year the user has contributions in, ascending. */
  years: YearTotals[];
  /** Every day with a count, all years, ascending and without duplicates. Days after the fetch are left out. */
  days: DayCount[];
  /** The period `recent` and `repositories` cover (the last 12 months): "YYYY-MM-DD" bounds, inclusive. */
  activityRange: { from: string; to: string };
  /** Totals for `activityRange`, for cards and the radar that match the 12-month calendar. */
  recent: Totals;
  repositories: RepositoryActivity[];
  /** Things that may make the numbers incomplete, in plain English. Empty when nothing is known to be wrong. */
  warnings: string[];
}
