import type { LibItem } from "./types";

/** The Library text filter: a title, a year ("2019") or a word from your own note matches. Case-insensitive; an empty query matches everything. */
export function matchesQuery(l: Pick<LibItem, "title" | "year" | "note">, q: string): boolean {
  const n = q.trim().toLowerCase();
  if (!n) return true;
  return l.title.toLowerCase().includes(n) || String(l.year ?? "").toLowerCase().includes(n) || (l.note ?? "").toLowerCase().includes(n);
}

/**
 * The Watching tab's default order: series with a new episode ready first, then the most recently progressed, then the ones with no saved place yet
 * (films too, which have no episodes). Stable: ties keep the incoming (newest-first) order.
 */
export function orderWatching(items: LibItem[]): LibItem[] {
  const rank = (l: LibItem) => (l.type === "tv" && l.newEp ? 0 : l.type === "tv" && l.progress ? 1 : 2);
  return items
    .map((l, i) => ({ l, i }))
    .sort((a, b) => rank(a.l) - rank(b.l) || (rank(a.l) < 2 ? b.l.updated - a.l.updated : 0) || a.i - b.i)
    .map((x) => x.l);
}

/** "Mar 2025": the month a title was watched. Fixed locale and UTC so the server render and the browser agree. */
// One formatter for every row: toLocaleDateString builds a new one per call, which cost a phone about a quarter of a second per Library open.
let monthFmt: Intl.DateTimeFormat | null = null;
const months = new Map<number, string>();
export function watchedMonth(ms: number | null | undefined): string | null {
  if (!ms) return null;
  const d = new Date(ms), key = d.getUTCFullYear() * 12 + d.getUTCMonth();
  let s = months.get(key);
  if (s === undefined) { monthFmt ??= new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }); s = monthFmt.format(d); months.set(key, s); }
  return s;
}

/** The Library's extra filters (the Filter popover). Empty string / false = off. Kept in the URL as `m`, `n`, `wy`, `dc`. */
export interface LibFilters { must: boolean; note: boolean; watchedYear: string; decade: string }
export const NO_FILTERS: LibFilters = { must: false, note: false, watchedYear: "", decade: "" };

const yearOfMs = (ms: number | null | undefined): string => (ms ? String(new Date(ms).getUTCFullYear()) : "");
/** "1990" for a release year of "1994", or "" when the year is unknown. */
export const decadeOf = (year: string | number | null | undefined): string => {
  const y = parseInt(String(year ?? ""), 10);
  return y > 1800 && y < 2200 ? String(Math.floor(y / 10) * 10) : "";
};
/** A year / decade param is valid when it is 4 digits (the decade also a multiple of ten); anything else is "off". */
export const cleanYear = (v: string | undefined): string => (v && /^(19|20)\d\d$/.test(v) ? v : "");
export const cleanDecade = (v: string | undefined): string => (cleanYear(v) && Number(v) % 10 === 0 ? (v as string) : "");

/** Must watch: on the To watch list with the Must priority. */
export const isMust = (l: Pick<LibItem, "status" | "priority">) => l.status === "watchlist" && l.priority === "must";

/** Keep what passes every active filter. Pure, stable (keeps the incoming order), returns the same array when nothing is on. */
export function applyFilters<T extends Pick<LibItem, "status" | "priority" | "note" | "watchedAt" | "year">>(items: T[], f: LibFilters): T[] {
  if (!f.must && !f.note && !f.watchedYear && !f.decade) return items;
  return items.filter((l) =>
    (!f.must || isMust(l)) &&
    (!f.note || l.note.trim() !== "") &&
    (!f.watchedYear || yearOfMs(l.watchedAt) === f.watchedYear) &&
    (!f.decade || decadeOf(l.year) === f.decade));
}

/** The years titles were watched in, newest first (the options of "Watched in"). */
export function watchedYears(items: Pick<LibItem, "watchedAt">[]): string[] {
  return [...new Set(items.map((l) => yearOfMs(l.watchedAt)).filter(Boolean))].sort((a, b) => Number(b) - Number(a));
}
/** The decades present in the library, newest first (the options of "Released in"). */
export function decadesIn(items: Pick<LibItem, "year">[]): string[] {
  return [...new Set(items.map((l) => decadeOf(l.year)).filter(Boolean))].sort((a, b) => Number(b) - Number(a));
}

/** How many filters are on (the badge on the Filter button). The kind switch is its own control and is not counted. */
export const activeCount = (f: LibFilters, rating: string): number =>
  Number(rating !== "any") + Number(f.must) + Number(f.note) + Number(!!f.watchedYear) + Number(!!f.decade);
