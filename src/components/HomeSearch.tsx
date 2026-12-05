"use client";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import Search from "./Search";

/**
 * The Browse tab's search box lives in the app layout, not in the Browse page, so it is on screen and usable the moment the tab opens
 * (app launch, tab tap), before the page's data arrives, and the same box (text, focus, phone keyboard) carries on when the page lands.
 * It follows the page under any popup: a title opened over Browse keeps it. While it holds a query, the Browse page (or its skeleton) hides.
 */
let searching = false;
const subs = new Set<() => void>();
const setSearching = (on: boolean) => { if (searching !== on) { searching = on; subs.forEach((f) => f()); } };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export function useHomeSearching() {
  return useSyncExternalStore(subscribe, () => searching, () => false);
}

/** The Browse page is the app group's own page, which Next reports as no segment (every other page in the group has one: "library", "title"…). */
export const isHomeSegment = (seg: string | null) => seg === null;

export function HomeSearch() {
  const home = isHomeSegment(useSelectedLayoutSegment());
  const onActive = useCallback((on: boolean) => setSearching(on), []);
  useEffect(() => { if (!home) setSearching(false); }, [home]);
  if (!home) return null;
  return <div className="cast-home cast-top"><Search onActive={onActive} /></div>;
}

/** Hides what sits under the search box while it shows results. */
export function HideWhileSearching({ children }: { children: React.ReactNode }) {
  return <div hidden={useHomeSearching()}>{children}</div>;
}
