"use client";
import Link from "next/link";
import { TitleLink } from "./Modal";
import { NextEpButton } from "./NextEp";
import { ImdbRate } from "./ImdbRate";
import { GlimpseButton } from "./Glimpse";
import { titleSpec } from "@/lib/glimpse";
import { memo, useEffect, useState } from "react";
import StarRating from "./StarRating";
import { Thumb } from "./ui";
import QuickMark from "./cast/QuickMark";
import { useLib } from "./cast/LibState";
import NewEpPill from "./NewEp";
import RowBadge from "./RowBadge";
import RelatedButton from "./cast/RelatedButton";
import { ResumeButton } from "./ResumeSheet";
import { stoppedLabel, stoppedPct } from "@/lib/film-resume";
import { typeLabel } from "@/lib/img";
import { setRating } from "@/app/actions";
import { PRIORITY_LABEL, STATUS_LABEL, markLabel, type LibItem, type Status } from "@/lib/types";
import { matchesQuery, watchedMonth } from "@/lib/library-view";

/**
 * What the row says about its status, in the single meta line (nothing the quick marks beside it already say):
 * Watched: "Mar 2025" in green (plain text; hidden when the row is too narrow, never clipped); To watch: only a "Must watch" marker (tap to flip to Some day); Watching film / Partly watched: the label (tap to flip).
 * A Watching series with a saved place says it with the episode chip instead, so no second chip.
 */
function RowStatus({ it, hasChip }: { it: LibItem; hasChip: boolean }) {
  const { get, mark } = useLib();
  const m = get(it.key);
  if (!m) return null;
  if (m.status === "watched") {
    const d = watchedMonth(it.watchedAt);
    return <span className="lib-when" title={d ? `Watched ${d}` : "Watched"}>{d ?? "Watched"}</span>;
  }
  if (m.status === "watching" && hasChip) return null;
  const must = m.status === "watchlist" && m.priority === "must";
  if (m.status === "watchlist" && !must) return null;
  const label = markLabel(m.status, m.priority);
  const cls = `pill ${must ? "must" : m.status}`;
  const flip = m.status === "watchlist" ? { text: `Make ${PRIORITY_LABEL.someday}`, run: () => mark(it, "watchlist", "someday") }
    : m.status === "watching" ? { text: `Make ${STATUS_LABEL.partial}`, run: () => mark(it, "partial") }
    : m.status === "partial" ? { text: `Make ${STATUS_LABEL.watching}`, run: () => mark(it, "watching") } : null;
  return flip
    ? <button type="button" className={`${cls} pill-flip`} onClick={flip.run} title={flip.text} aria-label={`${label}. ${flip.text}`}>{m.status === "partial" ? "Partly" : label}</button>
    : <span className={cls}>{label}</span>;
}

/**
 * The saved place of a Watching / Partly watched series as ONE chip ("S4 E16"), which opens the title popup at that episode (a link: no write, no TMDB call).
 * A Watching series also gets the labelled next button ("E17" + check icon): one tap logs that episode.
 */
function RowEpisode({ it, prog }: { it: LibItem; prog: { s: number; e: number } }) {
  const { get } = useLib();
  const m = get(it.key);
  return (
    <>
      <TitleLink className="pill ep-chip" k={it.key} it={it} ep={prog} title="Open this episode" aria-label={`Season ${prog.s} episode ${prog.e}. Open the episode list`}>S{prog.s} E{prog.e}</TitleLink>
      {m?.status === "watching" && <NextEpButton it={it}>{`E${prog.e + 1}`}</NextEpButton>}
    </>
  );
}

/** The one meta line under the title: stars, place, status text, then the quick marks at the right end. */
function RowMeta({ it }: { it: LibItem }) {
  const { get } = useLib();
  const m = get(it.key);
  const prog = it.type === "tv" && (m?.status === "watching" || m?.status === "partial") ? ((m.progress === undefined ? it.progress : m.progress) ?? null) : null;
  // No empty stars on a title you have not seen; a rating you already gave always shows.
  const stars = m && (m.status === "watched" || m.status === "partial" || it.rating > 0);
  return (
    <div className="lib-meta">
      {stars && <RowRating it={it} />}
      {prog && <RowEpisode it={it} prog={prog} />}
      <RowStatus it={it} hasChip={!!prog} />
      <QuickMark it={it} variant="inline" rate={false} />
    </div>
  );
}

/**
 * Stars on the Library row: rate without opening the title. One write (`setRating`), no refresh; tapping the lit star clears it (same as the popup).
 * The row shows the saved rating until a tap, then the tap at once; a failed save puts the old rating back.
 */
function RowRating({ it }: { it: LibItem }) {
  const lib = useLib();
  const m = lib.get(it.key);
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => { setOver(null); }, [it.rating, m === null]);
  if (!m) return null;
  const stars = over ?? it.rating;
  const rate = async (n: number) => {
    const next = stars === n ? 0 : n;
    const before = stars;
    setOver(next);
    try { await setRating(it.type, it.id, next); lib.touch(); if (next > 0) lib.markRich(it.key); }
    catch { setOver(before); lib.notify("Couldn’t save that rating. Try again."); }
  };
  return (
    <StarRating className="row-rate" value={stars} onRate={rate} label={`Your rating for ${it.title}`} />
  );
}

/** A Watching film's stopped time, read here so the row itself does not depend on the library state. */
function RowResume({ l }: { l: LibItem }) {
  const { get } = useLib();
  const m = l.type === "movie" ? get(l.key) : undefined;
  const st = m?.status === "watching" ? m.stopped : undefined;
  const of = l.stoppedOf ?? null;
  if (!st) return null;
  return <span className="rs-act-row"><ResumeButton it={l} stopped={st} runtime={of} className="btn sm gold" /></span>;
}
function RowSub({ l, children }: { l: LibItem; children?: React.ReactNode }) {
  const { get } = useLib();
  const m = l.type === "movie" ? get(l.key) : undefined;
  const st = m?.status === "watching" ? m.stopped : undefined;
  const of = l.stoppedOf ?? null;
  return (
    <>
      <span className="row-line">
        <span className="row-sub">{l.year} · {typeLabel(l.type)}<ImdbRate k={l.key} lead=" · " />{st ? ` · ${stoppedLabel(st, of)}` : ""}</span>
        {children}
      </span>
      {st && of ? <span className="rs-bar-line" role="img" aria-label={`${stoppedPct(st, of)} percent watched`}><i style={{ width: `${stoppedPct(st, of)}%` }} /></span> : null}
    </>
  );
}

/** One Library row. Memoised on the item, so typing in the filter box or marking another title re-renders only the rows whose own data changed. */
const LibRow = memo(function LibRow({ l }: { l: LibItem }) {
  return (
    <li className="row lib-row"><TitleLink className="row-link" k={l.key} it={l}>
      <Thumb path={l.poster} />
      <span className="row-main">
        <span className="row-title" title={l.title}>{l.title}</span>
        <RowSub l={l}><NewEpPill k={l.key} /><RowBadge k={l.key} /></RowSub>
      </span>
    </TitleLink><RowMeta it={l} /><GlimpseButton spec={titleSpec(l)} /><RelatedButton it={l} /><RowResume l={l} /></li>
  );
});

/** Rows in the first paint; the rest are added a batch at a time while the browser is idle. */
const FIRST_ROWS = 40, MORE_ROWS = 80;

/**
 * How many rows to render. A big library (hundreds of titles, each row with stars, marks and buttons) rendered and hydrated in one go blocked a phone
 * for well over a second on every open of Library. The first rows render with the page; the rest follow in idle-time batches, so scrolling, Back to a
 * deep position (ScrollKeeper waits for the height) and Ctrl-F still reach every row within a moment.
 */
function useGrowing(total: number, view: string): number {
  const [n, setN] = useState(FIRST_ROWS);
  // Another chip or kind is a new list: start small again so the switch is instant.
  const [seen, setSeen] = useState(view);
  if (seen !== view) { setSeen(view); setN(FIRST_ROWS); }
  useEffect(() => {
    if (n >= total) return;
    const grow = () => setN((x) => x + MORE_ROWS);
    // Safari has no requestIdleCallback: a short timer still lets the browser paint and take taps between batches.
    if (typeof window.requestIdleCallback === "function") { const id = window.requestIdleCallback(grow, { timeout: 300 }); return () => window.cancelIdleCallback(id); }
    const id = window.setTimeout(grow, 30);
    return () => window.clearTimeout(id);
  }, [n, total]);
  return n;
}

/** What an empty list says, by why it is empty: an empty tab, a rating filter with no hits, a kind with none. One line of why, then what to do. */
const TAB_EMPTY: Record<Status, { line: string; cta: string }> = {
  watchlist: { line: "Your to-watch list is empty. Tap the bookmark on any title to save it for later.", cta: "Find something to save" },
  watching: { line: "Nothing in progress. Mark a series or film Watching and it gets a one-tap Next ✓ to log each episode.", cta: "Find something to watch" },
  partial: { line: "Nothing parked. Partly watched is for things you started and set aside; move a Watching title here to park it.", cta: "Find something to watch" },
  watched: { line: "Nothing logged as watched yet. Tap the check on a title to log it and rate it with stars.", cta: "Find a title you have seen" },
};

function EmptyList({ filter, filtered, kind, onAll, onClearFilters }: { filter: Status | "all"; filtered: boolean; kind: "all" | "movie" | "tv"; onAll?: () => void; onClearFilters?: () => void }) {
  if (filtered) {
    return <div className="lib-empty"><p className="lib-empty-t">No titles match those filters.</p>{onClearFilters && <div className="lib-empty-a"><button type="button" className="btn" onClick={onClearFilters}>Clear filters</button></div>}</div>;
  }
  const tab = filter === "all" ? null : TAB_EMPTY[filter];
  const what = kind === "movie" ? "films" : kind === "tv" ? "series" : "titles";
  return (
    <div className="lib-empty">
      <p className="lib-empty-t">{tab ? tab.line : `No ${what} in your library yet.`}</p>
      <div className="lib-empty-a">
        <Link className="btn gold" href="/">{tab?.cta ?? "Find a title"}</Link>
        {(filter === "all" || filter === "watched") && <Link className="btn" href="/setup">Import from Letterboxd or IMDb</Link>}
        {filter !== "all" && onAll && <button type="button" className="linkish" onClick={onAll}>See your whole library</button>}
      </div>
    </div>
  );
}

export default memo(function LibraryList({ items, filter = "all", filtered = false, kind = "all", onAll, onClearFilters }: { items: LibItem[]; filter?: Status | "all"; filtered?: boolean; kind?: "all" | "movie" | "tv"; onAll?: () => void; onClearFilters?: () => void }) {
  const [q, setQ] = useState("");
  const list = items.filter((l) => matchesQuery(l, q));
  const shown = useGrowing(list.length, `${filter}|${kind}`);
  return (
    <>
      {items.length > 5 && <div className="field lib-find"><input dir="auto" type="search" aria-label="Filter library" placeholder="Filter by title, year or note" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
      {list.length > 0 && <p className="muted mono lib-count" aria-live="polite" style={{ margin: "10px 2px 0", fontSize: 13 }}>{list.length} {list.length === 1 ? "title" : "titles"}</p>}
      {list.length === 0 ? (q.trim()
        ? <p className="muted" style={{ marginTop: 20 }}>Nothing in this list matches “{q.trim()}”. <button type="button" className="linkish" onClick={() => setQ("")}>Clear the filter</button></p>
        : <EmptyList filter={filter} filtered={filtered} kind={kind} onAll={onAll} onClearFilters={onClearFilters} />) : (
        <div className="card" style={{ marginTop: 14 }}><ul className="rows">
          {(shown < list.length ? list.slice(0, shown) : list).map((l) => <LibRow key={l.key} l={l} />)}
        </ul></div>
      )}
    </>
  );
});
