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
import type { RatingFilter } from "@/lib/library-sort";

/** The status label as a fixed-width column. Tap it to flip To watch <-> Must watch or Watching <-> Partly watched. */
function StatusPill({ it }: { it: LibItem }) {
  const { get, mark } = useLib();
  const m = get(it.key);
  if (!m) return <span className="pill-slot" />;
  const must = m.status === "watchlist" && m.priority === "must";
  const label = markLabel(m.status, m.priority);
  const cls = `pill ${must ? "must" : m.status}`;
  const flip = m.status === "watchlist" ? { text: `Make ${PRIORITY_LABEL[must ? "someday" : "must"]}`, run: () => mark(it, "watchlist", must ? "someday" : "must") }
    : m.status === "watching" ? { text: `Make ${STATUS_LABEL.partial}`, run: () => mark(it, "partial") }
    : m.status === "partial" ? { text: `Make ${STATUS_LABEL.watching}`, run: () => mark(it, "watching") } : null;
  return (
    <span className="pill-slot">
      {flip ? <button type="button" className={`${cls} pill-flip`} onClick={flip.run} title={flip.text} aria-label={`${label}. ${flip.text}`}>{label}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5-5 5 5M7 14l5 5 5-5" /></svg></button>
        : <span className={cls}>{label}</span>}
    </span>
  );
}

/**
 * The saved place of a Watching / Partly watched series as a small chip ("S4 E16"). It opens the title popup with that episode open and in view, so the next
 * place can be picked there. Replaces the old "Watched ✓" button; it is a link, so it makes no write and no TMDB call.
 */
function RowEpisode({ it }: { it: LibItem }) {
  const { get } = useLib();
  const m = get(it.key);
  if (it.type !== "tv" || (m?.status !== "watching" && m?.status !== "partial")) return null;
  const prog = m.progress === undefined ? it.progress : m.progress;
  if (!prog) return null;
  return (
    <>
      <TitleLink className="pill ep-chip" k={it.key} it={it} ep={prog} title="Open this episode" aria-label={`Season ${prog.s} episode ${prog.e}. Open the episode list`}>S{prog.s} E{prog.e}</TitleLink>
      {m.status === "watching" && <NextEpButton it={it} />}
    </>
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
function RowSub({ l }: { l: LibItem }) {
  const { get } = useLib();
  const m = l.type === "movie" ? get(l.key) : undefined;
  const st = m?.status === "watching" ? m.stopped : undefined;
  const of = l.stoppedOf ?? null;
  return (
    <>
      <span className="row-sub">{l.year} · {typeLabel(l.type)}<ImdbRate k={l.key} lead=" · " />{st ? ` · ${stoppedLabel(st, of)}` : ""}</span>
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
        <RowSub l={l} />
        <NewEpPill k={l.key} />
        <RowBadge k={l.key} />
      </span>
    </TitleLink><RowRating it={l} /><RowEpisode it={l} /><StatusPill it={l} /><QuickMark it={l} variant="inline" rate={false} /><GlimpseButton spec={titleSpec(l)} /><RelatedButton it={l} /><RowResume l={l} /></li>
  );
});

/** What an empty list says, by why it is empty: an empty tab, a rating filter with no hits, a kind with none. One line of why, then what to do. */
const TAB_EMPTY: Record<Status, { line: string; cta: string }> = {
  watchlist: { line: "Your to-watch list is empty. Tap the bookmark on any title to save it for later.", cta: "Find something to save" },
  watching: { line: "Nothing in progress. Mark a series or film Watching and it gets a one-tap Next ✓ to log each episode.", cta: "Find something to watch" },
  partial: { line: "Nothing parked. Partly watched is for things you started and set aside; move a Watching title here to park it.", cta: "Find something to watch" },
  watched: { line: "Nothing logged as watched yet. Tap the check on a title to log it and rate it with stars.", cta: "Find a title you have seen" },
};

function EmptyList({ filter, rating, kind, onAll, onAnyRating }: { filter: Status | "all"; rating: RatingFilter; kind: "all" | "movie" | "tv"; onAll?: () => void; onAnyRating?: () => void }) {
  if (rating !== "any") {
    return <div className="lib-empty"><p className="lib-empty-t">No titles match that rating filter.</p>{onAnyRating && <div className="lib-empty-a"><button type="button" className="btn" onClick={onAnyRating}>Show any rating</button></div>}</div>;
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

export default memo(function LibraryList({ items, filter = "all", rating = "any", kind = "all", onAll, onAnyRating }: { items: LibItem[]; filter?: Status | "all"; rating?: RatingFilter; kind?: "all" | "movie" | "tv"; onAll?: () => void; onAnyRating?: () => void }) {
  const [q, setQ] = useState("");
  const list = items.filter((l) => !q.trim() || l.title.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      {items.length > 5 && <div className="field lib-find"><input type="search" aria-label="Filter library" placeholder="Filter your library" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
      {list.length > 0 && <p className="muted mono lib-count" aria-live="polite" style={{ margin: "10px 2px 0", fontSize: 13 }}>{list.length} {list.length === 1 ? "title" : "titles"}</p>}
      {list.length === 0 ? (q.trim()
        ? <p className="muted" style={{ marginTop: 20 }}>Nothing in this list matches “{q.trim()}”. <button type="button" className="linkish" onClick={() => setQ("")}>Clear the filter</button></p>
        : <EmptyList filter={filter} rating={rating} kind={kind} onAll={onAll} onAnyRating={onAnyRating} />) : (
        <div className="card" style={{ marginTop: 14 }}><ul className="rows">
          {list.map((l) => <LibRow key={l.key} l={l} />)}
        </ul></div>
      )}
    </>
  );
});
