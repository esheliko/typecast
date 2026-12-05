"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import StatsBody, { FEW } from "./StatsBody";
import { StatCardsSkeleton } from "./Skeletons";
import { useLibItems } from "./LibItems";
import { libraryStats, parseYear, watchedYears } from "@/lib/stats";

const noop = () => () => {};

/**
 * Stats drawn the moment the link is tapped, from the rows the app layout already holds (library/stats/loading.tsx): every count and bar
 * that needs only the library. The server page then takes over with the same numbers and adds the TMDB cards, which wait under their placeholder.
 * A hard load, or no rows known, shows `fallback` (the skeleton), as LibraryInstant does.
 */
export default function StatsInstant({ fallback }: { fallback: React.ReactNode }) {
  const lib = useLibItems();
  const y = useSearchParams().get("y") ?? undefined;
  const client = useSyncExternalStore(noop, () => true, () => false);
  const shown = useMemo(() => {
    if (!client || !lib) return null;
    try {
      const years = watchedYears(lib);
      const year = parseYear(y, years);
      return { s: libraryStats(lib, year, Date.now()), year, years };
    } catch { return null; }
  }, [client, lib, y]);
  if (!shown) return <>{fallback}</>;
  return <StatsBody {...shown} tmdb={shown.s.watched >= FEW ? <StatCardsSkeleton /> : null} />;
}

/**
 * Library's "Stats ›" link. Next keeps the Library page on screen until the Stats page arrives (its loading screen is never prefetched:
 * a prefetch stops at Library's own), so a tap puts the instant Stats up at once (StatsPending) until the route lands.
 */
let going = false;
const subs = new Set<() => void>();
const setGoing = (v: boolean) => { if (going !== v) { going = v; subs.forEach((f) => f()); } };
export function StatsLink() {
  return (
    <Link href="/library/stats" onClick={(e) => { if (!e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) setGoing(true); }}>
      Stats <span aria-hidden="true">›</span>
    </Link>
  );
}

/** In the app layout's main: the instant Stats while a tap on StatsLink is on its way (the page under it is hidden by CSS, `.pending-page`). */
export function StatsPending() {
  const path = usePathname();
  const g = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => going, () => false);
  const there = path.startsWith("/library/stats");
  useEffect(() => { if (there || !path.startsWith("/library")) setGoing(false); }, [there, path]);
  useEffect(() => { if (!g) return; const t = setTimeout(() => setGoing(false), 10000); return () => clearTimeout(t); }, [g]);
  return g && !there ? <div className="pending-page"><StatsInstant fallback={null} /></div> : null;
}
