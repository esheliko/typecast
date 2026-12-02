"use client";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import LibraryList from "./LibraryList";
import { useRef } from "react";
import { useRetained } from "@/lib/useRetained";
import { STATUS_LABEL, type LibItem, type Status } from "@/lib/types";
import { SORTS, RATINGS, isRatingFilter, orderItems, type RatingFilter, type SortKey } from "@/lib/library-sort";
import FilterPopover from "./FilterPopover";
import { KindSeg } from "./KindSeg";
import { KINDS, mixed, ofKind, type Kind } from "@/lib/kind";
import { LIBRARY_TAB_ORDER, tabGroup } from "@/lib/status-order";
import { NO_FILTERS, activeCount, applyFilters, decadesIn, orderWatching, watchedYears, type LibFilters } from "@/lib/library-view";

const TABS: [Status | "all", string][] = LIBRARY_TAB_ORDER.map((k) => [k, k === "all" ? "All" : STATUS_LABEL[k]]);

/** The filter chips and the list. Switching chips is instant (no server trip); the URL is kept in step so a refresh or shared link lands on the same filter. */
export default function LibraryView({ items, initial, initialSort = "watched", initialKind = "all", initialFlip = false, initialRating = "any", initialFilters = NO_FILTERS, top, between }: { items: LibItem[]; initial: Status | "all"; initialSort?: SortKey; initialKind?: Kind; initialFlip?: boolean; initialRating?: RatingFilter; initialFilters?: LibFilters; top?: React.ReactNode; between?: React.ReactNode }) {
  const [filter, setFilter] = useState<Status | "all">(initial);
  const [sort, setSort] = useState<SortKey>(initialSort);
  const [kind, setKind] = useState<Kind>(initialKind);
  const [flip, setFlip] = useState(initialFlip);
  const [rating, setRating] = useState<RatingFilter>(initialRating);
  const [fl, setFl] = useState<LibFilters>(initialFilters);
  const nActive = activeCount(fl, rating);
  const years = useMemo(() => watchedYears(items), [items]);
  const decades = useMemo(() => decadesIn(items), [items]);
  const pool = ofKind(items, kind);
  const count = (s: Status | "all") => (s === "all" ? pool.length : pool.filter((l) => l.status === s).length);
  // Rows hold their place while you work: an unmarked title stays (unmarked) so you can mark it again, and a changed one
  // stays in the list it was in. Where a row belongs is fixed when it first appears, and refreshed when you pick a chip.
  const [all, reset] = useRetained(items, "start");
  const where = useRef(new Map<string, { status: Status; must: boolean }>());
  for (const l of all) if (!where.current.has(l.key)) where.current.set(l.key, { status: l.status, must: l.priority === "must" });
  const picked = useMemo(() => {
    const ofType = ofKind(all, kind);
    return filter === "all" ? ofType : ofType.filter((l) => where.current.get(l.key)!.status === filter);
  }, [all, kind, filter]);
  // The arrow turns at once; the (possibly long) list re-orders only after the turn has finished, so a heavy render can't stall the animation.
  const [listFlip, setListFlip] = useState(initialFlip);
  useEffect(() => { const t = setTimeout(() => setListFlip(flip), 380); return () => clearTimeout(t); }, [flip]);
  // Memoised so the button's own (urgent) render never re-sorts or re-renders the list: that stall froze the flip animation.
  const shown = useMemo(() => {
    const sorted = orderItems(applyFilters(picked, fl), sort, listFlip, rating); // stable, so ties keep newest-first
    // The Watching tab, in its default order: a ready next episode first, then the most recently progressed, series with no place last.
    if (filter === "watching" && (sort === "added" || sort === "watched") && !listFlip) return orderWatching(sorted);
    return filter === "watchlist" && (sort === "added" || sort === "watched") && !listFlip ? [...sorted].sort((a, b) => Number(!where.current.get(a.key)!.must) - Number(!where.current.get(b.key)!.must)) : sorted; // default order puts must-watch first
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked, filter, sort, listFlip, rating, fl]);
  // Chips, kind and sort answer at once; the (long) list re-renders behind them and can be interrupted by the next tap.
  const listItems = useDeferredValue(shown);
  const setParam = (key: string, on: boolean) => {
    const u = new URL(window.location.href);
    if (on) u.searchParams.set(key, "1"); else u.searchParams.delete(key);
    window.history.replaceState(window.history.state, "", u);
  };
  function chooseRating(r: RatingFilter) {
    setRating(r);
    const u = new URL(window.location.href);
    u.searchParams.delete("u");
    if (r === "any") u.searchParams.delete("rt"); else u.searchParams.set("rt", r);
    window.history.replaceState(window.history.state, "", u);
  }
  const FL_PARAM = { must: "m", note: "n", watchedYear: "wy", decade: "dc" } as const;
  function chooseFilter(patch: Partial<LibFilters>) {
    setFl((cur) => ({ ...cur, ...patch }));
    const u = new URL(window.location.href);
    for (const [k, v] of Object.entries(patch) as [keyof LibFilters, boolean | string][]) {
      if (v === false || v === "") u.searchParams.delete(FL_PARAM[k]); else u.searchParams.set(FL_PARAM[k], v === true ? "1" : v);
    }
    window.history.replaceState(window.history.state, "", u);
  }
  const clearFilters = () => { chooseFilter(NO_FILTERS); if (rating !== "any") chooseRating("any"); };
  const chips: { key: string; text: string; off: () => void }[] = [];
  if (rating !== "any") chips.push({ key: "rt", text: rating === "none" ? "Unrated" : rating === "5" ? "5 stars" : `${rating}+ stars`, off: () => chooseRating("any") });
  if (fl.must) chips.push({ key: "m", text: "Must watch", off: () => chooseFilter({ must: false }) });
  if (fl.note) chips.push({ key: "n", text: "Has a note", off: () => chooseFilter({ note: false }) });
  if (fl.watchedYear) chips.push({ key: "wy", text: `Watched ${fl.watchedYear}`, off: () => chooseFilter({ watchedYear: "" }) });
  if (fl.decade) chips.push({ key: "dc", text: `${fl.decade}s`, off: () => chooseFilter({ decade: "" }) });
  function choose(k: Status | "all") {
    reset(); where.current.clear();
    setFilter(k);
    const u = new URL(window.location.href);
    if (k === "all") u.searchParams.delete("f"); else u.searchParams.set("f", k);
    window.history.replaceState(window.history.state, "", u);
  }
  function chooseKind(k: Kind) {
    setKind(k);
    const u = new URL(window.location.href);
    if (k === "all") u.searchParams.delete("k"); else u.searchParams.set("k", k);
    window.history.replaceState(window.history.state, "", u);
  }
  function chooseSort(k: SortKey) {
    setSort(k);
    const u = new URL(window.location.href);
    if (k === "watched") u.searchParams.delete("s"); else u.searchParams.set("s", k);
    window.history.replaceState(window.history.state, "", u);
  }
  const stickRef = useRef<HTMLDivElement>(null);
  const reapply = useRef<() => void>(() => {});
  // The pinned chips + sort bar collapse like a browser's address bar, tied to the finger/wheel. `off` (px, 0..R, R = their height) moves 1:1 with the scroll
  // distance (scroll down: slide up under the header, any upward scroll: slide back down), and the filter box (pinned right under them) moves with them, so
  // when they are gone it sits directly under the header. The offset is written straight onto the two elements' sticky `top` (no state per scroll event, and
  // NOT a custom property on <html>: that restyles every node on the page, ~30 ms a tick on a big library, which made the reveal stutter). When scrolling stops,
  // a half-way stack settles in the direction you were going (never while a finger is still down).
  useEffect(() => {
    const el = stickRef.current;
    if (!el) return;
    let R = 0, off = 0, last = window.scrollY, dir = 0, down = false, raf = 0, idle: ReturnType<typeof setTimeout> | undefined;
    let find: HTMLElement | null = null;
    const apply = (v: number) => {
      off = Math.min(R, Math.max(0, v));
      el.style.top = `calc(var(--top-h, 56px) - 1px - ${off}px)`;
      if (!find?.isConnected) find = document.querySelector<HTMLElement>(".lib-find");
      if (find) find.style.top = `calc(var(--top-h, 56px) + ${R}px - 1px - ${off}px)`;
    };
    const measure = () => { R = el.getBoundingClientRect().height; apply(off); };
    reapply.current = () => { find = null; apply(off); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const settle = () => {
      if (down) return;
      const from = off, to = dir < 0 || window.scrollY < R ? 0 : R;
      if (from === to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { apply(to); return; }
      const t0 = performance.now();
      const step = (now: number) => { const k = Math.min(1, (now - t0) / 160); apply(from + (to - from) * (1 - (1 - k) * (1 - k))); if (k < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    };
    const onScroll = () => {
      const y = window.scrollY, d = y - last;
      last = y;
      cancelAnimationFrame(raf);
      if (d) dir = d;
      apply(y <= 0 ? 0 : off + d);
      clearTimeout(idle);
      idle = setTimeout(settle, 140);
    };
    const touch = (on: boolean) => () => { down = on; if (!on) { clearTimeout(idle); idle = setTimeout(settle, 140); } };
    const ts = touch(true), te = touch(false);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", ts, { passive: true });
    window.addEventListener("touchend", te, { passive: true });
    window.addEventListener("touchcancel", te, { passive: true });
    return () => {
      ro.disconnect(); cancelAnimationFrame(raf); clearTimeout(idle);
      window.removeEventListener("scroll", onScroll); window.removeEventListener("touchstart", ts); window.removeEventListener("touchend", te); window.removeEventListener("touchcancel", te);
      el.style.top = ""; if (find?.isConnected) find.style.top = "";
    };
  }, []);
  useEffect(() => { reapply.current(); }); // the filter box appears/disappears with the list: give it the current offset
  return (
    <>
      {top}
      <div className="lib-stick" ref={stickRef}>
      <div className="chips scroll lib-chips" role="group" aria-label="Filter">
        {TABS.map(([k, label], i) => { const { group, pairStart } = tabGroup(k, i); return <button key={k} type="button" className={`chip${group ? ` lib-${group}` : ""}${pairStart ? " lib-pair-start" : ""}`} aria-pressed={filter === k} onClick={() => choose(k)}>{label} <span className="mono">{count(k)}</span></button>; })}
      </div>
      <div className="bz-bar lib-bar" style={{ marginTop: 8 }}>
        <span className="sortgrp">
          <button type="button" className="sort-flip" aria-pressed={flip} aria-label="Flip sort order" title={flip ? "Reversed: click to restore" : "Click to reverse the order"} onClick={() => { setFlip(!flip); setParam("r", !flip); }}>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 5v14m0 0-5-5m5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <label className="pillsel" title="Sort by">
            <select aria-label="Sort library" value={sort} onChange={(e) => chooseSort(e.target.value as SortKey)}>
              {SORTS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
        </span>
        {/* Wide screens: the Both / Films / Series switch (one tap). Phones: a compact select so the bar stays one line. */}
        {(kind !== "all" || mixed(items)) && <span className="lib-kind-seg"><KindSeg value={kind} onChange={chooseKind} /></span>}
        {(kind !== "all" || mixed(items)) && (
          <label className="pillsel lib-kind" title="Films or series">
            <select aria-label="Films or series" value={kind} onChange={(e) => chooseKind(e.target.value as Kind)}>
              {KINDS.map(([k, text]) => <option key={k} value={k}>{text}</option>)}
            </select>
          </label>
        )}
        <FilterPopover label="Filter" title="Filter your library" count={nActive} onClear={clearFilters}>
          <div className="fp-field">
            <label htmlFor="fp-rating">My rating</label>
            <select id="fp-rating" value={rating} onChange={(e) => isRatingFilter(e.target.value) && chooseRating(e.target.value)}>
              {RATINGS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </div>
          <div className="fp-field">
            <span className="fp-l">Only show</span>
            <div className="chips">
              <button type="button" className="chip" aria-pressed={fl.must} onClick={() => chooseFilter({ must: !fl.must })}>Must watch</button>
              <button type="button" className="chip" aria-pressed={fl.note} onClick={() => chooseFilter({ note: !fl.note })}>Has a note</button>
            </div>
          </div>
          {years.length > 0 && (
            <div className="fp-field">
              <label htmlFor="fp-wy">Watched in</label>
              <select id="fp-wy" value={fl.watchedYear} onChange={(e) => chooseFilter({ watchedYear: e.target.value })}>
                <option value="">Any year</option>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          )}
          {decades.length > 0 && (
            <div className="fp-field">
              <label htmlFor="fp-dc">Released in</label>
              <select id="fp-dc" value={fl.decade} onChange={(e) => chooseFilter({ decade: e.target.value })}>
                <option value="">Any decade</option>
                {decades.map((d) => <option key={d} value={d}>{d}s</option>)}
              </select>
            </div>
          )}
        </FilterPopover>
      </div>
      {chips.length > 0 && (
        <div className="chips scroll lib-active" role="group" aria-label="Active filters">
          {chips.map((c) => (
            <button key={c.key} type="button" className="chip sm lib-x" onClick={c.off} aria-label={`Remove filter: ${c.text}`}>
              {c.text}
              <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
            </button>
          ))}
        </div>
      )}
      </div>
      {between}
      <LibraryList items={listItems} filter={filter} filtered={nActive > 0} kind={kind} onAll={() => choose("all")} onClearFilters={clearFilters} />
    </>
  );
}
