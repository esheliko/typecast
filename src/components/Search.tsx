"use client";
import { PersonLink, TitleLink } from "./Modal";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Avatar, Thumb } from "./ui";
import { Poster } from "./cast/Browse";
import QuickMark from "./cast/QuickMark";
import { useLib } from "./cast/LibState";
import { KindFilter } from "./KindSeg";
import { img } from "@/lib/img";
import { layoutSearch, namesTop, norm, pickCollections, youKnowFrom, type PersonHit, type TitleHit } from "@/lib/search-intent";
import { parseQuery } from "@/lib/search-query";
import type { BrowseItem, SearchHit } from "@/lib/types";
import { ImdbRate } from "@/components/ImdbRate";
import { FindAnswer, useActorFind } from "./who/FindAnswer";
import GoogleLink from "./who/GoogleLink";
import PairConnect from "./cast/PairConnect";
import { warmSides } from "@/lib/pair-hits";
import { splitPair, splitCandidates } from "@/lib/search-pair";
import { useSearchLog } from "@/lib/useSearchLog";

type Coll = { id: number; name: string; pop?: number; votes?: number; items: BrowseItem[] };

const WEAK = "Weaker matches";
const QUERY = "tc:search-query";
const LAUNCH_QUERY = "tc:launch-query", LAUNCH_FOCUS = "tc:launch-focus"; // written by public/launch.html
const RECENT = "tc:recent-searches";
const readRecent = (): string[] => { try { const v = JSON.parse(localStorage.getItem(RECENT) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 6) : []; } catch { return []; } };
const writeRecent = (v: string[]) => { try { localStorage.setItem(RECENT, JSON.stringify(v)); } catch { /* private mode: no recents */ } };

/** Search box for the cast tab. While it has a query, its results take the place of the page below it. */
export default function Search({ onActive }: { onActive: (on: boolean) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [colls, setColls] = useState<Coll[]>([]);
  const [fix, setFix] = useState<string | null>(null);
  const [exact, setExact] = useState(false);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");
  const [focused, setFocused] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [pairShown, setPairShown] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const term = q.trim();
  // A trailing year ("dune 2021") or episode code ("succession s03e09") is cut off the title words; the API asks TMDB for the year.
  const pq = useMemo(() => parseQuery(term), [term]);
  const qt = pq.text;
  const { get } = useLib();
  // "Who's that?" logic too (an actor and a part, a title and a character...): only for several words, and only shown when it says more than the plain results.
  const { actor: who, finding: whoBusy } = useActorFind(qt, !/\s/.test(qt));

  useEffect(() => { onActive(term.length >= 2); }, [term, onActive]);
  useSearchLog("main", { term, ready: state === "error" || (state === "idle" && !!hits), box, fix, error: state === "error" ? error : undefined });
  useEffect(() => { setRecent(readRecent()); }, []);
  // Tapping the Browse tab while already on it clears the query (Tabs fires this).
  useEffect(() => {
    const clear = () => { setQ(""); setExact(false); };
    window.addEventListener("tc:clear-search", clear);
    return () => window.removeEventListener("tc:clear-search", clear);
  }, []);
  // Text typed before this box came alive is kept: in the installed app's start page (public/launch.html, which hands it over in
  // sessionStorage) or in this box while the page was still loading. Otherwise a refresh keeps the typed query (a normal visit starts empty).
  useEffect(() => {
    const el = input.current;
    try {
      const early = sessionStorage.getItem(LAUNCH_QUERY), focus = sessionStorage.getItem(LAUNCH_FOCUS);
      sessionStorage.removeItem(LAUNCH_QUERY); sessionStorage.removeItem(LAUNCH_FOCUS);
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      const saved = nav?.type === "reload" ? sessionStorage.getItem(QUERY) : null;
      const v = el?.value || early || saved;
      if (v) setQ(v);
      if (el && focus) { el.focus({ preventScroll: true }); el.setSelectionRange(9999, 9999); }
    } catch { if (el?.value) setQ(el.value); }
  }, []);
  useEffect(() => { try { if (q) sessionStorage.setItem(QUERY, q); else sessionStorage.removeItem(QUERY); } catch { /* storage unavailable */ } }, [q]);
  useEffect(() => {
    if (term.length < 2) { setHits(null); setFix(null); setState("idle"); return; }
    const ctl = new AbortController();
    setState("loading");
    const t = setTimeout(async () => {
      warmSides(term); // a typed "A + B" starts looking up its sides now, not after this search has come back
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(term)}${exact ? "&exact=1" : ""}`, { signal: ctl.signal });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "Search failed.");
        setHits(j.hits); setColls(j.collections ?? []); setFix(j.didYouMean ?? null); setState("idle");
      } catch (e) { if ((e as Error).name !== "AbortError") { setError((e as Error).message); setState("error"); } }
    }, 250);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [term, exact]);

  // "/" focuses search from anywhere on the page, as on most sites.
  useEffect(() => {
    const k = (e: KeyboardEvent | globalThis.KeyboardEvent) => { if (e.key === "/" && !(e.target as HTMLElement).closest("input,textarea,select")) { e.preventDefault(); input.current?.focus(); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);

  // Decided once when a result set arrives, so marking a title here never makes the list jump around.
  const getRef = useRef(get);
  getRef.current = get;
  const lay = useMemo(() => (hits ? layoutSearch(fix ?? qt, hits, (k) => getRef.current(k), pq.year) : null), [hits, fix, qt, pq.year]);
  // An episode code: the series (the top result when it is one, else the best series found) leads and its row opens that episode.
  const epHit = useMemo(() => {
    if (!(pq.ep || pq.season) || !lay) return null;
    const isTv = (h: SearchHit | null | undefined): h is TitleHit => h?.kind === "title" && h.type === "tv";
    return isTv(lay.top) ? lay.top : lay.titles.find(isTv) ?? lay.folded.find(isTv) ?? null;
  }, [pq.ep, pq.season, lay]);
  const top = epHit ?? lay?.top ?? null;
  // The text is just the top result's name, whole or half-typed: no guesses above it (docs/features/search.md, "Best match first").
  const clear = useMemo(() => namesTop(fix ?? qt, top), [fix, qt, top]);
  const showWho = !pairShown && !clear && !!who && !who.plain && !!(who.person || who.title || who.people?.length);
  const alsoHit = epHit && lay?.top && lay.top !== epHit ? lay.top : lay?.also ?? null;
  const shownColls = useMemo(() => pickCollections(colls, lay, (k) => getRef.current(k)), [colls, lay]);
  // A title already listed in a collection above is not repeated under "More titles" / "Weaker matches".
  const dedup = useMemo(() => {
    if (!lay) return null;
    const seen = new Set(shownColls.flatMap((c) => c.items.map((i) => i.key)));
    return seen.size ? { ...lay, titles: lay.titles.filter((h) => !seen.has(h.key)), folded: lay.folded.filter((h) => !seen.has(h.key)) } : lay;
  }, [lay, shownColls]);
  // "A + B" / "A and B": the connection between two people or two titles, unless the whole text is itself a title ("Pride and Prejudice").
  const pair = useMemo(() => {
    const p = splitPair(qt);
    return p && !(top?.kind === "title" && norm(top.title) === norm(qt)) ? p : null;
  }, [qt, top]);
  const cuts = useMemo(() => (pair || (top?.kind === "title" && norm(top.title) === norm(qt)) ? [] : splitCandidates(qt)), [qt, pair, top]);
  // No separator, no clear title or person ("sheldon penny", "ted mosby", "nolan harper lucy tim"): maybe characters of one show.
  const charText = useMemo(() => {
    const n = qt.split(/\s+/).length;
    if (pair || clear || !lay || n < 2 || n > 6 || pq.ep || pq.season || pq.year) return null;
    // A clear title or person that is most of what was typed ("tom hanks", "tom hanks movies") is the answer; one that is only a part of it ("nolan harper" in "nolan harper lucy tim") is not.
    const named = top ? norm(top.kind === "person" ? top.name : top.title).split(" ").length : 0;
    return named * 2 > n ? null : qt;
  }, [qt, pq.ep, pq.season, pq.year, pair, clear, lay, top]);
  const known = useMemo(() => (top?.kind === "person" ? youKnowFrom(top, (k) => getRef.current(k)) : []), [top]);

  const links = useCallback(() => Array.from(box.current?.querySelectorAll<HTMLAnchorElement>('a[href^="/title/"]:not([tabindex="-1"]), a[href^="/person/"]') ?? []), []);
  const remember = () => { if (term.length < 2) return; const next = [term, ...readRecent().filter((x) => x.toLowerCase() !== term.toLowerCase())].slice(0, 6); writeRecent(next); setRecent(next); };
  const onInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") { if (q) setQ(""); else input.current?.blur(); }
    else if (e.key === "ArrowDown") { const first = links()[0]; if (first) { e.preventDefault(); first.focus(); } }
  };
  const onResultsKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const a = (e.target as HTMLElement).closest("a");
    if (!a) return;
    const all = links(), i = all.indexOf(a as HTMLAnchorElement);
    if (i < 0) return;
    e.preventDefault();
    if (e.key === "ArrowUp" && i === 0) input.current?.focus(); else all[Math.min(all.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  };
  const submit = () => {
    // Enter opens the top result when there is a clear one; otherwise it just closes the phone keyboard, as before.
    const first = box.current?.querySelector<HTMLAnchorElement>("[data-top] a[href]");
    if (first) { remember(); first.click(); } else input.current?.blur();
  };

  const people = lay?.people ?? [];
  const summary = !lay ? "" : `${hits?.length ?? 0} ${hits?.length === 1 ? "result" : "results"}${top ? `, top result ${top.kind === "person" ? top.name : top.title}` : ""}`;
  const recents = focused && !q && recent.length > 0;
  return (
    <>
      <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="field">
          <input dir="auto" ref={input} type="search" aria-label="Search films, series and people" placeholder="Search a film, series or person" value={q}
            onChange={(e) => { setQ(e.target.value); setExact(false); }} onKeyDown={onInputKey} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} enterKeyHint="search" autoComplete="off" />
        </div>
        {recents && (
          <div className="recent" onMouseDown={(e) => e.preventDefault()}>
            <span className="row-sub">Recent</span>
            <div className="recent-list">
              {recent.map((r) => <button key={r} type="button" className="chip" onClick={() => { setQ(r); setExact(false); }}>{r}</button>)}
            </div>
            <button type="button" className="chip sm" aria-label="Clear recent searches" title="Clear recent searches" onClick={() => { writeRecent([]); setRecent([]); }}>✕</button>
          </div>
        )}
      </form>
      {term.length >= 2 && (
        <div className="results" ref={box} onKeyDown={onResultsKey} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) remember(); }}>
          <p className="sr-only" role="status" aria-live="polite">{state === "idle" ? summary : ""}</p>
          {state === "loading" && !hits && <p className="muted" style={{ marginTop: 20 }}><span className="spin" aria-hidden="true" />Searching…</p>}
          {state === "error" && <p className="err" role="alert" style={{ marginTop: 20 }}>{error}</p>}
          {hits && state !== "error" && (
            <div style={{ opacity: state === "loading" ? 0.55 : 1, transition: "opacity .15s" }}>
              {fix && <p className="muted" style={{ marginTop: 16 }}>Showing results for <b>{fix}</b>. <button type="button" className="linkish" onClick={() => setExact(true)}>Search for &quot;{term}&quot; instead</button></p>}
              {hits.length === 0 && colls.length === 0 && !showWho && !pairShown && whoBusy && <p className="muted" style={{ marginTop: 20 }}><span className="spin" aria-hidden="true" />Searching…</p>}
              {hits.length === 0 && colls.length === 0 && !showWho && !pairShown && !whoBusy && (
                <div className="search-empty">
                  <h2>No results for &ldquo;{term}&rdquo;</h2>
                  <ul>
                    <li>Check the spelling, or type fewer words.</li>
                    <li>Try the original title: foreign films and series are listed under it.</li>
                    <li>Search by an actor: a name, or an actor and a part, finds the title.</li>
                  </ul>
                  <GoogleLink term={term} />
                </div>
              )}
              {(pair || cuts.length > 0 || charText) && <PairConnect pair={pair} cuts={cuts} charText={charText} onShown={setPairShown} />}
              {showWho && who && (
                <div className="whs">
                  <h2>Who&rsquo;s that?</h2>
                  <FindAnswer actor={who} term={term} />
                  <GoogleLink term={term} />
                </div>
              )}
              {top && (
                <>
                  <h2>Top result</h2>
                  <TopRow hit={top} known={known} ep={top === epHit ? pq.ep : undefined} season={top === epHit ? pq.season : undefined} />
                </>
              )}
              {alsoHit && (
                <>
                  <h2>Also</h2>
                  <TopRow hit={alsoHit} known={alsoHit.kind === "person" ? youKnowFrom(alsoHit, (k) => getRef.current(k)) : []} />
                </>
              )}
              {shownColls.map((c) => (
                <div key={c.id}>
                  <h2>{c.name}</h2>
                  <ul className="grid">{c.items.map((h) => <li key={h.key}><Poster it={h} /></li>)}</ul>
                </div>
              ))}
              {people.length > 0 && (
                <>
                  <h2>{lay?.intent === "person" ? `Also named ${term}` : "People"}</h2>
                  <PeopleStrip people={people} />
                </>
              )}
              {dedup && dedup.titles.length + dedup.folded.length > 0 && (
                <>
                  <h2>{!dedup.titles.length ? WEAK : top ? "More titles" : "Films and series"}</h2>
                  {/* One Films / Series switch for both lists. */}
                  <KindFilter items={[...dedup.titles, ...dedup.folded]}>{(shown) => {
                    const weak = new Set(dedup.folded), good = shown.filter((h) => !weak.has(h)), rest = shown.filter((h) => weak.has(h));
                    return (
                      <>
                        {good.length > 0 && <ul className="grid">{good.map((h) => <li key={h.key}><Poster it={h} /></li>)}</ul>}
                        {rest.length > 0 && dedup.titles.length > 0 && <h2>{WEAK}</h2>}
                        {rest.length > 0 && <WeakList items={rest} />}
                      </>
                    );
                  }}</KindFilter>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

/** Weaker matches: always shown, last, as small quiet rows, so a real match never looks like one of them. No marks, rating or other request per row: a tap opens the title. */
function WeakList({ items }: { items: TitleHit[] }) {
  return (
    <ul className="weak-list" aria-label={WEAK}>
      {items.map((h) => (
        <li key={h.key}>
          <TitleLink k={h.key} it={h} className="weak-row">
            <Thumb path={h.poster} />
            <span className="weak-text"><span className="weak-t">{h.title}</span><span className="row-sub">{[h.type === "tv" ? "Series" : "Film", h.year || "TBA"].join(" · ")}</span></span>
          </TitleLink>
        </li>
      ))}
    </ul>
  );
}

function PeopleStrip({ people }: { people: PersonHit[] }) {
  return (
    <div className="chips scroll people">
      {people.map((h) => (
        <PersonLink key={h.id} className="person-chip" pid={h.id} it={h}>
          <Avatar photo={h.photo} name={h.name} />
          <span><span className="nm">{h.name}</span><span className="row-sub">{h.knownFor.slice(0, 2).join(", ") || h.dept}</span></span>
        </PersonLink>
      ))}
    </div>
  );
}

/** One plain row for the best match: a person (with what you know them from) or a title (with its quick marks). */
function TopRow({ hit, known, ep, season }: { hit: SearchHit; known: string[]; ep?: { s: number; e: number }; season?: number }) {
  if (hit.kind === "person") {
    return (
      <div className="top-row" data-top="">
        <PersonLink className="top-main" pid={hit.id} it={hit}>
          <Avatar photo={hit.photo} name={hit.name} />
          <span className="top-text">
            <span className="nm">{hit.name}</span>
            <span className="row-sub">{hit.dept || "Person"}</span>
            {known.length > 0 ? <span className="row-sub know">You know them from {known.join(", ")}</span> : hit.knownFor.length > 0 && <span className="row-sub">{hit.knownFor.join(", ")}</span>}
          </span>
        </PersonLink>
      </div>
    );
  }
  const t: TitleHit = hit;
  return (
    <div className="top-row" data-top="">
      <TitleLink className="top-main" k={t.key} it={t} ep={ep}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {t.poster ? <img className="top-poster" src={img(t.poster, "w154")} alt="" decoding="async" /> : <span className="top-poster ph" />}
        <span className="top-text">
          <span className="nm" title={t.title}>{t.title}</span>
          <span className="row-sub">{[t.type === "tv" ? "Series" : "Film", t.year || "TBA"].join(" · ")}<ImdbRate k={t.key} lead=" · " /></span>
          {ep && <span className="row-sub know">Opens season {ep.s}, episode {ep.e}</span>}
          {!ep && season && <span className="row-sub know">Opens the series (season {season} is in its episode list)</span>}
        </span>
      </TitleLink>
      <QuickMark it={t} variant="inline" />
    </div>
  );
}
