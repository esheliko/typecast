"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

const Query = createContext({ q: "", poke: () => {} });

/**
 * Filters the cast list below it by actor or character name. Long casts are cut to their first rows (`MoreRows` inside the list):
 * the rest is not in the page until "Show all" is tapped or something is typed here, which keeps the page light and the Tab order short.
 * `total`: a series' full count, including the rows (li.extra) that only show when they match a search.
 */
export default function CastFilter({ children, total }: { children: React.ReactNode; total?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [tick, setTick] = useState(0);
  const poke = useCallback(() => setTick((t) => t + 1), []);
  const ctx = useMemo(() => ({ q: q.trim(), poke }), [q, poke]);
  useEffect(() => {
    const n = q.trim().toLowerCase();
    box.current?.querySelectorAll<HTMLElement>("li.credit").forEach((li) => { li.hidden = n ? !(li.dataset.q ?? "").includes(n) : li.classList.contains("extra"); });
  }, [q, tick]);
  return (
    <div ref={box}>
      <input type="search" aria-label="Find an actor or character" placeholder={total ? `Find anyone of all ${total} who appeared` : "Find an actor or character"} onChange={(e) => setQ(e.target.value)} style={{ width: "100%", marginBottom: 6 }} />
      <Query.Provider value={ctx}>{children}</Query.Provider>
    </div>
  );
}

/**
 * The rows after the first few, inside the cast `<ul>`. Mounted only when opened or when the filter box has text.
 * `search`: rows that exist only to be found by the filter box (a series' long guest tail): no button, they mount only while something is typed.
 */
export function MoreRows({ count, search, children }: { count?: number; search?: boolean; children: React.ReactNode }) {
  const { q, poke } = useContext(Query);
  const [open, setOpen] = useState(false);
  const show = open || q !== "";
  useEffect(() => { if (show) poke(); }, [show, poke]);
  return (
    <>
      {show && children}
      {!search && !open && (
        <li className="credit-more">
          <button type="button" className="btn sm" onClick={() => setOpen(true)} aria-label={`Show ${count} more cast members`}>Show {count} more</button>
        </li>
      )}
    </>
  );
}
