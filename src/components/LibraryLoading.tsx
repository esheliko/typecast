"use client";
import { usePathname } from "next/navigation";
import LibraryInstant from "./LibraryInstant";
import StatsInstant from "./StatsInstant";
import { StatsSkeleton } from "./Skeletons";

/**
 * library/loading.tsx also stands in for /library/stats: a prefetch stops at the first loading screen on the way, which is Library's,
 * so without this a tap on Stats showed the Library list again until the Stats page arrived. Each path gets its own instant view.
 */
export default function LibraryLoading({ fallback }: { fallback: React.ReactNode }) {
  return usePathname().startsWith("/library/stats") ? <StatsInstant fallback={<StatsSkeleton />} /> : <LibraryInstant fallback={fallback} />;
}
