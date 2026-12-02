import { userMessage } from "@/lib/errors";
import Link from "next/link";
import { Suspense } from "react";
import LibraryView from "@/components/LibraryView";
import UpNext from "@/components/UpNext";
import { cookies } from "next/headers";
import { parseUi, UI_COOKIE, type UiPrefs } from "@/lib/ui-prefs";
import Upcoming, { UpcomingSkeleton } from "@/components/Upcoming";
import { rankUpNext, realServices } from "@/lib/upnext";
import { loadUpNext } from "@/lib/upnext-data";
import { hasUpcomingCandidates, loadUpcoming } from "@/lib/upcoming-data";
import { libraryPicks, pickEntry } from "@/lib/upcoming-picks";

import { dayOf } from "@/lib/upcoming";
import { tzOf } from "@/lib/today";
import { isSort, isRatingFilter } from "@/lib/library-sort";
import { isKind } from "@/lib/kind";
import { cleanDecade, cleanYear } from "@/lib/library-view";
import { SuggestionRows } from "@/components/cast/CreditList";
import { currentUid, getLibrary, getProfile } from "@/lib/library";
import { getTitle } from "@/lib/tmdb";
import type { LibItem, Related, Status } from "@/lib/types";

/** How long the Upcoming section waits for "you may like" picks before showing without them. */
const PICKS_MS = 2500;

export const metadata = { title: "Library" };

/** Decoration: if it fails for any reason the library itself must still show, with the reason in small text. */
async function Suggestions({ lib }: { lib: LibItem[] }) {
  try { return await suggestionsInner(lib); }
  catch (e) {
    return <p className="muted" style={{ marginTop: 20, fontSize: 12 }}>Suggestions unavailable: {userMessage(e, "library suggestions")}</p>;
  }
}

async function suggestionsInner(lib: LibItem[]) {
  const have = new Set(lib.map((l) => l.key));
  const map = new Map<string, { r: Related; from: string[] }>();
  const titles = await Promise.all(lib.slice(0, 12).map((l) => getTitle(l.type, l.id).catch(() => null)));
  titles.forEach((t) => {
    if (!t) return;
    t.related.forEach((r) => {
      if (have.has(r.key)) return;
      const e = map.get(r.key) ?? { r, from: [] };
      e.from.push(t.title); map.set(r.key, e);
    });
  });
  const sg = [...map.values()].sort((a, b) => b.from.length - a.from.length).slice(0, 8);
  if (!sg.length) return null;
  return (
    <>
      <h2>Suggested from your library</h2>
      <SuggestionRows items={sg.map(({ r, from }) => ({ ...r, why: `Because of ${from.slice(0, 2).join(", ")}` }))} />
    </>
  );
}

/** Watch next ranked on the library alone: instant, and the fallback whenever TMDB is slow or fails. */
const quickPicks = (lib: LibItem[]) => rankUpNext(lib, { now: Date.now(), facts: new Map(), hasServices: false }, new Set(), 32);

/** Watch next with TMDB facts (streaming, taste, new episodes, discoveries). Decoration: on any failure it keeps the quick ranking. */
async function WatchNext({ lib, prefs }: { lib: LibItem[]; prefs: UiPrefs }) {
  try {
    const profile = await getProfile();
    return <UpNext picks={await loadUpNext(lib, profile)} services={realServices(profile.services).length ? "yes" : "no"} prefs={prefs} />;
  } catch (e) {
    console.error("Watch next failed", e);
    return <UpNext picks={quickPicks(lib)} services="failed" prefs={prefs} />;
  }
}

/** Decoration: unreleased films and next episodes from the library. On any failure it renders nothing. */
async function UpcomingFromList({ lib, prefs }: { lib: LibItem[]; prefs: UiPrefs }) {
  try {
    const now = Date.now();
    const [profile, uid] = await Promise.all([getProfile(), currentUid().catch(() => null)]);
    const today = dayOf(now, tzOf(profile.country));
    // Picks are a bonus on top: they get a short time budget (the ranking keeps going and is cached for the next visit) and fail soft.
    let picks: Awaited<ReturnType<typeof libraryPicks>> = [];
    const pickP = libraryPicks(lib, profile.country, uid ?? undefined).then((p) => { picks = p; }, (e) => console.error("Upcoming picks failed", e));
    const [entries] = await Promise.all([loadUpcoming(lib, profile, now), Promise.race([pickP, new Promise((r) => setTimeout(r, PICKS_MS))])]);
    const suggested = picks.map((p) => pickEntry(p, today)).filter((e): e is NonNullable<typeof e> => !!e);
    return entries.length || suggested.length ? <Upcoming entries={entries} picks={suggested} today={today} open={prefs.upOpen && prefs.unClosed} /> : null;
  } catch (e) {
    console.error("Upcoming failed", e);
    return null;
  }
}

export default async function Library({ searchParams }: { searchParams: Promise<{ f?: string; s?: string; k?: string; r?: string; u?: string; rt?: string; m?: string; n?: string; wy?: string; dc?: string }> }) {
  const { f, s, k, r, u, rt, m, n, wy, dc } = await searchParams;
  let lib: LibItem[];
  try { lib = await getLibrary(); }
  catch (e) {
    return <div className="page"><p className="muted" style={{ marginTop: 20 }}>Could not load your library: {userMessage(e, "library load")}</p></div>;
  }
  const prefs = parseUi((await cookies()).get(UI_COOKIE)?.value);
  const filter = (["watching", "partial", "watchlist", "watched"] as string[]).includes(f ?? "") ? (f as Status) : "all";
  return (
    <div className="page">
      {lib.length === 0 ? (
        <div className="lib-welcome">
          <div className="page-head"><h1>Library</h1></div>
          <div className="card lib-hero">
            <svg className="lib-hero-art" viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="14" width="48" height="36" rx="5" /><path d="M8 24h48M20 14v10M32 14v10M44 14v10M26 32l14 8-14 8z" /></svg>
            <h2 className="lib-hero-t">Start your library</h2>
            <p className="muted">Everything you track lives here: what you have seen, what you are watching, and what is next. Watch next and your stats get smarter with every title.</p>
            <div className="lib-hero-a">
              <Link className="btn gold" href="/">Find your first title</Link>
              <Link className="btn" href="/setup">Import from Letterboxd or IMDb</Link>
            </div>
            <ol className="lib-hero-steps">
              <li><b>Search</b> a film or series on Browse.</li>
              <li><b>Tap</b> the eye, bookmark or check to track it.</li>
              <li><b>Rate</b> a few you have seen and Watch next tunes itself.</li>
            </ol>
          </div>
        </div>
      ) : <><div className="page-head"><h1>Library</h1><Link href="/library/stats">Stats <span aria-hidden="true">›</span></Link></div><LibraryView items={lib} initial={filter} initialSort={isSort(s) ? s : "watched"} initialKind={isKind(k) && k !== "all" ? k : "all"} initialFlip={r === "1"} initialRating={isRatingFilter(rt) ? rt : u === "1" ? "none" : "any"} initialFilters={{ must: m === "1", note: n === "1", watchedYear: cleanYear(wy), decade: cleanDecade(dc) }}
        top={<div className="lib-top">
          <Suspense fallback={<UpNext picks={quickPicks(lib)} services="pending" prefs={prefs} />}><WatchNext lib={lib} prefs={prefs} /></Suspense>
          <Suspense fallback={hasUpcomingCandidates(lib) || lib.length >= 3 ? <UpcomingSkeleton open={prefs.upOpen && prefs.unClosed} /> : null}><UpcomingFromList lib={lib} prefs={prefs} /></Suspense>
        </div>} /></>}
      {lib.length > 0 && <Suspense fallback={null}><Suggestions lib={lib} /></Suspense>}
    </div>
  );
}
