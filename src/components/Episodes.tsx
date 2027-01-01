"use client";
import { smooth } from "@/lib/motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { setWatchedUpTo } from "@/app/actions";
import { CreditRow } from "./CreditRow";
import { aired, airsLabel, epCode, fmtDate, nextAfter, plural, prevEpisode, untilLabel, upTo } from "@/lib/episodes";
import { useLib } from "./cast/LibState";
import { SpoilerGate } from "./SpoilerGate";
import { lineCacheKey, lineParams, markLine, pageFor } from "@/lib/spoiler-line";
import { loadFaces, loadImdbEps, loadSeason, startSeason, type Season } from "@/lib/season-load";
import { usePageLine } from "./PageLine";
import { img } from "@/lib/img";
import { facesText, type EpisodeFaces } from "@/lib/episode-faces";
import type { EnrichedMember, Episode, EpisodeLite, Status } from "@/lib/types";

interface EpCast { guests: EnrichedMember[]; cast: EnrichedMember[] }

type P = { s: number; e: number } | null;
const light = (c: EnrichedMember | Episode["guests"][number]): EnrichedMember => ({ hits: [], also: [], top: [], ...c });

/**
 * Every season and episode of a series: names, air dates, runtimes, ratings, and per episode its plot, director, writers and
 * guest stars (with where you know them from). Your progress is a checklist: tap an episode's tick to mark it and everything
 * before it watched (adding the series as Watching if needed), tap your last ticked one to step back, Undo reverts the last
 * change. Finishing an ended series offers to mark it Watched. Other parts of the page (cast rows, the next-episode line)
 * open an episode here via a "tc:episode" event.
 */
export default function Episodes({ item, seasons, progress, status, today, ended, latest, next: upcoming }: {
  item: { id: number; title: string; year: string; poster: string | null };
  seasons: { n: number; eps: number }[]; progress: P; status: Status | null; today: string;
  /** Whether the series has ended, its newest aired episode and the next scheduled one (for "finished" / "caught up"). */
  ended: boolean; latest: EpisodeLite | null; next: EpisodeLite | null;
}) {
  const lib = useLib();
  const [p, setP] = useState<P>(progress);
  const [st, setSt] = useState(status);
  const [s, setS] = useState(() => startSeason(seasons, progress));
  const [data, setData] = useState<Season | null>(null);
  // The saved place is in the library marks (set only once a save has landed, never while it is in flight): the line, and so the cache key, follow it exactly.
  const pageCtx = usePageLine();
  const tvKey = `tv:${item.id}`;
  const reqPage = pageFor(pageCtx, tvKey);
  const line = markLine(tvKey, lib.get(tvKey), { page: reqPage });
  const lineRef = useRef(line); lineRef.current = line;
  const lineTagKey = lineCacheKey({ page: reqPage, line });
  // Seasons whose gate was opened with Show: this view only, nothing is saved.
  const [shown, setShown] = useState<ReadonlySet<number>>(new Set());
  const lastSeason = useRef("");
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [undo, setUndo] = useState<{ to: P; st: Status | null } | null>(null);
  const [fail, setFail] = useState("");
  const root = useRef<HTMLElement>(null);
  const want = useRef<number | null>(null);

  useEffect(() => {
    let live = true;
    // A new season clears the list; a new saved place or a Show keeps the old list on screen until the new answer arrives.
    const here = `${item.id}:${s}`;
    if (lastSeason.current !== here) { lastSeason.current = here; setData(null); }
    setErr("");
    loadSeason(item.id, s, lineRef.current, reqPage, shown.has(s)).then((d) => { if (live) setData(d); }, (e: Error) => { if (live) setErr(e.message); });
    return () => { live = false; };
    // `lineTagKey` stands for the line and the page: the effect reruns exactly when the question changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, s, lineTagKey, shown]);

  // Faces per episode: asked at the same moment as the season itself (they were asked one after the other), and applied once the list is there. Another place or Show is another question; a failure leaves the rows plain.
  // IMDb's score per episode (one call per season); nothing shows until it arrives or when IMDb has none.
  const [imdbEps, setImdbEps] = useState<Record<number, number>>({});
  useEffect(() => {
    let live = true;
    setImdbEps({});
    loadImdbEps(item.id, s).then((eps) => { if (live) setImdbEps(eps); });
    return () => { live = false; };
  }, [item.id, s]);
  const [faces, setFaces] = useState<Map<number, EpisodeFaces> | null>(null);
  useEffect(() => {
    let live = true;
    loadFaces(item.id, s, lineTagKey, reqPage, shown.has(s)).then((l) => { if (live) setFaces(new Map(l.map((f) => [f.e, f]))); }, () => { if (live) setFaces(null); });
    return () => { live = false; };
    // `lineTagKey` stands for the line and the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, s, lineTagKey, shown]);

  // Once the asked-for episode is on screen, open it and bring it into view.
  useEffect(() => {
    if (!data || want.current === null) return;
    const e = want.current; want.current = null;
    setOpen(e);
    requestAnimationFrame(() => root.current?.querySelector(`[data-ep="${e}"]`)?.scrollIntoView({ behavior: smooth(), block: "start" }));
  }, [data]);

  const jump = useCallback((ss: number, e: number) => {
    want.current = e;
    if (ss === s && data) { setOpen(e); want.current = null; requestAnimationFrame(() => root.current?.querySelector(`[data-ep="${e}"]`)?.scrollIntoView({ behavior: smooth(), block: "start" })); }
    else setS(ss);
  }, [s, data]);
  // Opened from a Library row's episode chip (`?ep=S.E`): open that episode once, when the popup first shows.
  const epParam = useSearchParams().get("ep");
  const epAsked = useRef<string | null>(null);
  useEffect(() => {
    const m = epParam && epAsked.current !== epParam ? /^(\d+)\.(\d+)$/.exec(epParam) : null;
    if (m) { epAsked.current = epParam; jump(Number(m[1]), Number(m[2])); }
  }, [epParam, jump]);
  useEffect(() => {
    const on = (ev: Event) => { const d = (ev as CustomEvent<{ s: number; e: number }>).detail; if (d) jump(d.s, d.e); };
    window.addEventListener("tc:episode", on);
    return () => window.removeEventListener("tc:episode", on);
  }, [jump]);

  // "Episodes" (JumpNav): to your own place when it is further down than the first screen of the list, else to the top of the list.
  // Asked while the season still loads: to the top now, and on to your place once the rows are there.
  const toPlace = useRef(false);
  const goToPlace = useCallback(() => {
    const box = root.current, row = box?.querySelector<HTMLElement>("[data-place]");
    const far = !!box && !!row && row.getBoundingClientRect().bottom - box.getBoundingClientRect().top > window.innerHeight * 0.75;
    (far ? row : box)?.scrollIntoView({ behavior: smooth(), block: far ? "center" : "start" });
  }, []);
  useEffect(() => {
    const on = () => { toPlace.current = !data; goToPlace(); };
    window.addEventListener("tc:episodes", on);
    return () => window.removeEventListener("tc:episodes", on);
  }, [data, goToPlace]);
  useEffect(() => {
    if (!data || !toPlace.current) return;
    toPlace.current = false;
    requestAnimationFrame(goToPlace);
  }, [data, goToPlace]);
  // The season on screen always has its button in view: a long series opened on season 7 showed S1 to S6. Only the strip moves, never the page.
  const strip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = strip.current, chip = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !chip) return;
    const a = el.getBoundingClientRect(), b = chip.getBoundingClientRect();
    if (b.left < a.left || b.right > a.right) el.scrollLeft += b.left - a.left - (a.width - b.width) / 2;
  }, [s]);

  /** Moves your progress to `to` (null clears it), on screen at once; puts it back if the save fails. */
  async function moveTo(to: P, offerUndo = true): Promise<boolean> {
    const before = p, beforeSt = st;
    setSaving(true); setFail(""); setP(to);
    try {
      const now = await setWatchedUpTo(item, to?.s ?? 1, to?.e ?? 0);
      setSt(now);
      lib.setPlace(tvKey, to, now);
      setUndo(offerUndo ? { to: before, st: beforeSt } : null);
      lib.touch();
      setSaving(false);
      return true;
    } catch { setP(before); setSt(beforeSt); setFail("Could not save. Check your connection and try again."); }
    setSaving(false);
    return false;
  }
  /**
   * Undo puts the place back, and the status too when the tick changed it: a first tick adds the series as Watching, so undoing
   * it takes the series back out of the library (or back to To watch) instead of leaving it under Watching with nothing ticked.
   */
  async function undoLast(u: { to: P; st: Status | null }) {
    if (!(await moveTo(u.to, false))) return;
    if (u.st === null || u.st === "watchlist") {
      lib.mark({ key: tvKey, type: "tv", id: item.id, title: item.title, year: item.year, poster: item.poster }, u.st, undefined, true, { sure: true });
      setSt(u.st);
    }
  }
  const markUpTo = (x: { s: number; e: number }) => moveTo({ s: x.s, e: x.e });
  /** The tick on a watched episode: you stopped just before it. */
  const untick = (x: { s: number; e: number }) => moveTo(prevEpisode(x, seasons));

  const finished = ended && !!latest && upTo(latest, p);
  const caughtUp = !!p && !!latest && !ended && upTo(latest, p);
  const markSeries = () => lib.mark({ key: `tv:${item.id}`, type: "tv", id: item.id, title: item.title, year: item.year, poster: item.poster }, "watched");
  const seriesWatched = (lib.get(`tv:${item.id}`)?.status ?? st) === "watched";

  const eps = data?.episodes ?? [];
  // "Up next" is the episode right after your progress: the next one in its season, or the first of the next season once that one is done.
  const done = p ? p.e >= (seasons.find((x) => x.n === p.s)?.eps ?? Infinity) : false;
  const nextSeason = p ? seasons.find((x) => x.n > p.s)?.n : undefined;
  const next = !p || !eps.length ? null : s === p.s ? nextAfter(eps, p) : done && s === nextSeason ? eps[0] : null;
  // Your place in this list: the next episode, or the last one you saw when a running series has no next one yet.
  const place = next ?? (caughtUp && p?.s === s ? p : null);
  const seasonInfo = seasons.find((x) => x.n === s);
  const airedCount = eps.filter((x) => aired(x, today)).length;
  const lastAiredHere = [...eps].reverse().find((x) => aired(x, today)) ?? null;
  // The tick-all button marks everything up to its last episode, earlier seasons included: when those are not done yet, its label says so.
  const earlierOpen = s > 0 && seasons.some((x) => x.n > 0 && x.n < s && !upTo({ s: x.n, e: x.eps }, p));
  const list = seasons;

  return (
    <section ref={root} className="eps" id="episodes" aria-label="Episodes">
      <h2>Episodes</h2>
      {list.length > 1 && (
        <div ref={strip} className="ep-seasons" role="group" aria-label="Season">
          {list.map((x) => (
            <button key={x.n} type="button" className="chip" aria-pressed={x.n === s} onClick={() => { setOpen(null); setS(x.n); }}>
              {x.n === 0 ? "Specials" : `S${x.n}`}{p && x.n > 0 && (p.s > x.n || (p.s === x.n && done)) ? " ✓" : ""}
            </button>
          ))}
        </div>
      )}
      <div className="card">
        <div className="ep-shead">
          <span className="row-title" style={{ fontSize: 17 }}>{data?.name ?? (s === 0 ? "Specials" : `Season ${s}`)}</span>
          <span className="small muted">
            {[seasonInfo?.eps ? plural(seasonInfo.eps, "episode") : "", data?.air ? fmtDate(data.air).slice(-4) : "", data && airedCount < eps.length ? `${airedCount} aired so far` : ""].filter(Boolean).join(" · ")}
          </span>
          {lastAiredHere && !upTo(lastAiredHere, p) && (
            <button type="button" className="btn sm" disabled={saving} onClick={() => markUpTo(lastAiredHere)}>{earlierOpen ? `Tick all up to ${epCode(lastAiredHere.s, lastAiredHere.e)}` : airedCount < eps.length ? "Tick all aired" : "Tick whole season"}</button>
          )}
        </div>
        {(undo || fail) && (
          <div className="ep-note small" role="status">
            {fail ? <span className="err">{fail}</span> : <>{p ? `Up to ${epCode(p.s, p.e)}` : "No episodes ticked"} <button type="button" className="linkish" disabled={saving} onClick={() => undoLast(undo!)}>Undo</button></>}
          </div>
        )}
        {finished && !seriesWatched && (
          <div className="ep-note small">That was the last episode. <button type="button" className="btn sm gold" onClick={markSeries}>Mark {item.title} Watched</button></div>
        )}
        {caughtUp && (
          <div className="ep-note small">You are caught up.{upcoming?.air && airsLabel(upcoming.air, today) ? ` New episode ${airsLabel(upcoming.air, today)} (${epCode(upcoming.s, upcoming.e)}).` : ""}</div>
        )}
        {err && <p className="err small" style={{ padding: "0 14px 12px" }}>{err}</p>}
        {/* While the season loads: its rows already (the count is known) with your ticks, names and dates to follow. Nothing to tap until they arrive. */}
        {!data && !err && (
          <ul className="ep-list" aria-busy="true" aria-label="Loading episodes">
            {Array.from({ length: Math.min(seasonInfo?.eps || 6, 40) }, (_, i) => {
              const seen = upTo({ s, e: i + 1 }, p);
              return (
                <li key={i} className={`ep${seen ? " ep-seen" : ""}`} aria-hidden="true">
                  <div className="ep-row">
                    <span className="ep-n">{i + 1}</span>
                    <span className="ep-main"><span className="sk-b" style={{ display: "block", width: `${45 + ((i * 37) % 35)}%`, height: 15 }} /><span className="sk-b" style={{ display: "block", width: 120, height: 11, marginTop: 6 }} /></span>
                  </div>
                  {seen && <span className="ep-tick" aria-pressed="true">✓</span>}
                </li>
              );
            })}
          </ul>
        )}
        {data && eps.length === 0 && <p className="muted small" style={{ padding: "0 14px 12px" }}>No episodes listed yet.</p>}
        {data?.hidden && (
          <div style={{ padding: "0 14px" }}><SpoilerGate title={item.title} hidden={data.hidden} what="episode names and plots" hintKey={`tv:${item.id}`} placeHref={`/watching?k=tv-${item.id}`}
            onShow={() => setShown((v) => new Set(v).add(s))} /></div>
        )}
        <ul className="ep-list">
          {eps.map((x) => {
            const isOpen = open === x.e, seen = upTo(x, p), out = aired(x, today), isNext = next?.s === x.s && next?.e === x.e;
            const sub = [out ? fmtDate(x.air, true) : x.air ? `${fmtDate(x.air, true)} · ${untilLabel(x.air, today)}` : "No date yet", x.runtime ? `${x.runtime} min` : "", imdbEps[x.e] ? `IMDb ${imdbEps[x.e].toFixed(1)}` : ""].filter(Boolean).join(" · ");
            return (
              <li key={x.e} data-ep={x.e} data-place={place?.s === x.s && place?.e === x.e ? "" : undefined} className={`ep${seen ? " ep-seen" : ""}${out ? "" : " ep-soon"}${isOpen ? " ep-open" : ""}`}>
                <button type="button" className="ep-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : x.e)}>
                  <span className="ep-n">{x.e}</span>
                  <span className="ep-main">
                    <span className="ep-name">{x.name || `Episode ${x.e}`}</span>
                    <span className="ep-sub">{sub}</span>
                    <FacesLine x={x} f={x.hidden ? { e: x.e, hidden: true } : faces?.get(x.e)} />
                  </span>
                  {isNext && <span className="pill watching">Up next</span>}
                  {!isNext && x.finale && <span className="pill">Finale</span>}
                </button>
                {out && (
                  <button type="button" className="ep-tick" aria-pressed={seen} disabled={saving}
                    aria-label={seen ? `Watched ${epCode(x.s, x.e)}. Tap to untick` : `Mark watched up to ${epCode(x.s, x.e)}`}
                    title={seen ? "Watched (tap if you stopped before this one)" : "Watched up to here"}
                    onClick={() => (seen ? untick(x) : markUpTo(x))}>✓</button>
                )}
                {isOpen && x.hidden && <div className="ep-panel"><p className="small muted" style={{ margin: 0 }}>The plot, crew and guest stars of {epCode(x.s, x.e)} are hidden. Use Show above to see this season.</p></div>}
                {isOpen && !x.hidden && <EpisodePanel tv={item.id} x={x} mine={!!p && p.s === x.s && p.e === x.e} canMark={out} saving={saving} onMark={() => markUpTo(x)} status={st} lk={lineTagKey} page={reqPage} />}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Up to 3 round faces and a short text under an episode's line; later episodes of a Watching series show a quiet chip and nothing else. */
function FacesLine({ x, f }: { x: { e: number }; f: EpisodeFaces | undefined }) {
  if (!f) return null;
  if (f.hidden) return <span className="epf epf-hid" aria-label={`Cast of episode ${x.e} hidden`}>cast hidden</span>;
  if (!f.faces.length) return null;
  return (
    <span className="epf">
      <span className="epf-stack" aria-hidden="true">
        {f.faces.map((g) => g.photo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img key={g.id} className="epf-face" src={img(g.photo, "w92")} alt="" loading="lazy" decoding="async" />
          : <span key={g.id} className="epf-face epf-none">{g.name.slice(0, 1)}</span>)}
      </span>
      <span className="epf-txt">{facesText(f)}</span>
    </span>
  );
}

const castCache = new Map<string, Promise<EpCast>>();
function loadCast(tv: number, s: number, e: number, lk: string, page: { key: string; spoilersShown: boolean } | null): Promise<EpCast> {
  const k = `${tv}:${s}:${e}:${lk}`;
  let p = castCache.get(k);
  if (!p) {
    const extra = new URLSearchParams(lineParams({ page })).toString();
    p = fetch(`/api/episode?tv=${tv}&s=${s}&e=${e}${extra ? `&${extra}` : ""}`).then(async (r) => { if (!r.ok) throw new Error("lookup failed"); return r.json(); });
    p.catch(() => castCache.delete(k));
    castCache.set(k, p);
  }
  return p;
}

/** One opened episode: still, plot, director and writers, guest stars (where you know them from fills in), and the progress button. */
function EpisodePanel({ tv, x, mine, canMark, saving, onMark, status, lk, page }: { lk: string; page: { key: string; spoilersShown: boolean } | null; tv: number; x: Episode; mine: boolean; canMark: boolean; saving: boolean; onMark: () => void; status: Status | null }) {
  const [cast, setCast] = useState<EpCast | null>(null);
  useEffect(() => {
    let live = true;
    loadCast(tv, x.s, x.e, lk, page).then((c) => { if (live) setCast(c); }, () => { /* keep the plain guest list */ });
    return () => { live = false; };
    // `lk` stands for the line and the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tv, x.s, x.e, lk]);
  const byId = new Map((cast?.guests ?? []).map((g) => [g.id, g]));
  const guests = x.guests.length ? x.guests.map((g) => ({ ...light(g), ...byId.get(g.id), credits: g.credits })) : (cast?.guests ?? []);
  const regulars = cast?.cast.filter((c) => !guests.some((g) => g.id === c.id)) ?? [];
  const crew = [x.directors.length ? `Directed by ${x.directors.join(", ")}` : "", x.writers.length ? `Written by ${x.writers.join(", ")}` : ""].filter(Boolean);
  const show = { id: tv, episodes: 0 };
  return (
    <div className="ep-panel">
      <div className="ep-top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {x.still && <img className="ep-still" src={img(x.still, "w300")} alt="" loading="lazy" decoding="async" />}
        <div style={{ minWidth: 0 }}>
          <div className="mono small muted">{epCode(x.s, x.e)}{x.air ? ` · ${fmtDate(x.air, true)}` : ""}</div>
          {crew.map((c) => <div key={c} className="small">{c}</div>)}
          {x.overview && <p className="small" style={{ margin: "8px 0 0" }}>{x.overview}</p>}
          {canMark && (mine
            ? <div className="small" style={{ marginTop: 8, color: "var(--good)" }}>✓ You are up to here</div>
            : <button type="button" className="btn sm gold" style={{ marginTop: 8 }} disabled={saving} onClick={onMark}>{saving ? "Saving…" : status ? "Watched up to here" : "Watching: up to here"}</button>)}
        </div>
      </div>
      {guests.length > 0 && (
        <>
          <div className="apps-head" style={{ marginTop: 12 }}>Guest stars</div>
          <ul className="credits">{guests.map((g) => <CreditRow key={g.id} c={g} pending={!cast} tv={show} />)}</ul>
        </>
      )}
      {regulars.length > 0 && (
        <details className="cw" style={{ marginTop: 10 }}>
          <summary>Regulars in this episode<span className="cw-n">{regulars.length}</span></summary>
          <ul className="credits">{regulars.map((g) => <CreditRow key={g.id} c={g} />)}</ul>
        </details>
      )}
      {guests.length === 0 && cast && regulars.length === 0 && <p className="muted small" style={{ marginTop: 10 }}>No cast listed for this episode.</p>}
    </div>
  );
}
