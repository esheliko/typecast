"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";
import LibraryView from "./LibraryView";
import UpNext from "./UpNext";
import { UpcomingSkeleton } from "./Upcoming";
import { useLibItems } from "./LibItems";
import { rankUpNext } from "@/lib/upnext";
import { candidates, dayOf } from "@/lib/upcoming";
import { parseUi, UI_COOKIE } from "@/lib/ui-prefs";
import { isSort, isRatingFilter } from "@/lib/library-sort";
import { isKind } from "@/lib/kind";
import { cleanDecade, cleanYear } from "@/lib/library-view";
import type { Status } from "@/lib/types";

const noop = () => () => {};

/**
 * Library drawn the moment its tab is tapped, from the rows the app layout already holds (library/loading.tsx renders this while the
 * server page is on its way). Same markup and starting state as the page's first paint: the list, the quick Watch next ranking and the
 * Upcoming placeholder. The server page then takes over and fills in Watch next with TMDB facts, Upcoming and suggestions.
 * With no rows known (or an empty library) it returns null and the caller shows the skeleton.
 */
export default function LibraryInstant({ fallback }: { fallback: React.ReactNode }) {
  const lib = useLibItems();
  const sp = useSearchParams();
  // A hard load of /library (server HTML, then hydration) keeps the skeleton: the cookie and the clock would differ between server and browser.
  // A tap on the tab is a client render, where this is true at once.
  const client = useSyncExternalStore(noop, () => true, () => false);
  const prefs = useMemo(() => parseUi(client ? document.cookie.match(new RegExp(`(?:^|; )${UI_COOKIE}=([^;]*)`))?.[1] : undefined), [client]);
  const quick = useMemo(() => (client && lib ? rankUpNext(lib, { now: Date.now(), facts: new Map(), hasServices: false }, new Set(), 32) : []), [client, lib]);
  if (!client || !lib || lib.length === 0) return <>{fallback}</>;
  const one = (k: string) => sp.get(k) ?? undefined;
  const f = one("f"), s = one("s"), k = one("k"), rt = one("rt");
  const filter = (["watching", "partial", "watchlist", "watched"] as string[]).includes(f ?? "") ? (f as Status) : "all";
  const upcoming = candidates(lib, dayOf(Date.now()), 1).length > 0 || lib.length >= 3;
  return (
    <div className="page">
      <div className="page-head"><h1>Library</h1><Link href="/library/stats">Stats <span aria-hidden="true">›</span></Link></div>
      <LibraryView items={lib} initial={filter} initialSort={isSort(s) ? s : "watched"} initialKind={isKind(k) && k !== "all" ? k : "all"} initialFlip={one("r") === "1"}
        initialRating={isRatingFilter(rt) ? rt : one("u") === "1" ? "none" : "any"}
        initialFilters={{ must: one("m") === "1", note: one("n") === "1", watchedYear: cleanYear(one("wy")), decade: cleanDecade(one("dc")) }}
        top={<div className="lib-top">
          <UpNext picks={quick} services="pending" prefs={prefs} />
          {upcoming && <UpcomingSkeleton open={prefs.upOpen && prefs.unClosed} />}
        </div>} />
    </div>
  );
}
