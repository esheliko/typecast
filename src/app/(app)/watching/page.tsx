import Link from "next/link";
import { cookies } from "next/headers";
import { WhoApp } from "@/components/who/WhoApp";
import { WhoStart } from "@/components/who/WhoStart";
import { loadBrief } from "@/lib/who-data";
import { parseUrlKey, posFromParams } from "@/lib/who-scope";
import { getLibrary, getProfile } from "@/lib/library";
import { normalizePlace, openingPos, pickUpCards, resumePlace, switchCards } from "@/lib/watch-library";
import { todayFor } from "@/lib/today";
import { parseWatch, WATCH_COOKIE } from "@/lib/watching";
import type { Pos } from "@/lib/who-types";

export const metadata = { title: "Now playing" };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Watching now: who is on screen, where you know them from, and facts about the title. Which title:
 * `?k=tv-79744`, else the current watch. Where you are: `?s=2&e=8` in the URL, else the watch cookie, else the place saved in the library, else not set.
 */
export default async function WhoPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const watch = parseWatch((await cookies()).get(WATCH_COOKIE)?.value);
  const k = parseUrlKey(one(sp.k));
  const target = k ?? (watch ? { type: watch.type, id: watch.id } : null);
  // `?search=1` (from the title switcher) shows the search even while a watch exists. It changes nothing: the watch stays as it is.
  if (!target || (one(sp.search) === "1" && !k)) {
    // "Pick up where you left off": decoration, so a failure shows nothing.
    const cards = await getLibrary().then((l) => pickUpCards(l)).catch(() => []);
    return <WhoStart pickUp={cards} />;
  }
  // The library is cached per request, so the place lookup below and the switcher share one read; it runs beside TMDB, not after it.
  const [brief, lib] = await Promise.all([loadBrief(target.type, target.id).catch(() => null), getLibrary().catch(() => null)]);
  if (!brief) {
    return (
      <div className="wx wx-start"><div className="wx-startbox">
        <h1 className="wx-startt">Couldn&rsquo;t load that title</h1>
        <p className="muted">The film and TV database isn&rsquo;t answering right now. Try again in a moment.</p>
        <Link className="btn" href="/watching">Start again</Link>
      </div></div>
    );
  }
  let pos: Pos | null = null;
  let savedProgress: { s: number; e: number } | null = null;
  if (target.type === "tv") {
    const mine = watch && watch.key === brief.key ? watch : null;
    const row = lib?.find((l) => l.key === brief.key);
    savedProgress = row?.progress ?? null;
    // No place in the URL: this device's watch, else the episode AFTER the library's progress ("watched up to"), else not set (the page never writes it back just for opening).
    const saved = one(sp.s) != null || mine ? null : resumePlace(row, brief.seasons);
    pos = openingPos(one(sp.s) != null, posFromParams(one(sp.s), one(sp.e)), mine ? (mine.pos ?? { s: mine.s ?? 1, e: mine.e ?? 1 }) : null, saved);
    // A link built without season sizes ("S3 E23" after a 22-episode season) rolls over to the next season's first episode.
    if (pos.s != null && pos.e != null && pos.s > 0 && pos.e > 0) pos = normalizePlace({ s: pos.s, e: pos.e }, brief.seasons);
  }
  const today = todayFor((await getProfile().catch(() => null))?.country);
  // Decoration: no switcher on any failure or when there is no other Watching title.
  const others = lib ? switchCards(lib, brief.key) : [];
  return <WhoApp key={`${brief.key}`} brief={brief} initialPos={pos} today={today} others={others} savedProgress={savedProgress} />;
}
