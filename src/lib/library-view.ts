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
export function watchedMonth(ms: number | null | undefined): string | null {
  if (!ms) return null;
  return new Date(ms).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}
