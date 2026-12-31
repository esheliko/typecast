"use client";
import { useRouter } from "next/navigation";
import { KindIcon } from "@/components/KindIcon";
import { useCallback, useEffect, useLayoutEffect, useOptimistic, useRef, useState, useTransition } from "react";
import BrowseFilters from "../BrowseFilters";
import FilterPopover from "../FilterPopover";
import { TitleLink } from "../Modal";
import { GlimpseButton } from "../Glimpse";
import { titleSpec } from "@/lib/glimpse";
import { useLib } from "./LibState";
import PassedCell from "./PassedCell";
import QuickMark from "./QuickMark";
import RelatedButton from "./RelatedButton";
import type { Nudge } from "@/lib/nudges";
import { SORTS, convertGenres, hideRule, toParams, type BrowseQuery, type Sort, type Tag } from "@/lib/browse";
import { img } from "@/lib/img";
import { dueLabel } from "@/lib/upcoming";
import { newEpLabel } from "@/lib/new-episode";
import { faded, loadPassed, type Passed } from "@/lib/passed";
import { STATUS_LABEL, type BrowseItem, type BrowseList, type BrowseType } from "@/lib/types";
import { ImdbRate } from "@/components/ImdbRate";
import { keptSalt, saltCookie } from "@/lib/foryou-salt";
import { HELD_KEY, heldCookie, heldFor, parseHeld, showing, type Held } from "@/lib/foryou-held";
import { levelFromCookie } from "@/lib/cpu-level";

const LISTS: { k: BrowseList; label: string; tv?: string }[] = [
  { k: "foryou", label: "For you" },
  { k: "upcoming", label: "Upcoming" },
  { k: "trending", label: "Trending" },
  { k: "popular", label: "Popular" },
  { k: "top", label: "Top rated" },
  { k: "new", label: "New releases" },
];

export interface Page { items: BrowseItem[]; page: number; more: boolean; notice?: string }
export interface BrowseProps {
  /** Filters from the URL (genres, years, people, studios, themes, sort, rating, my services). */
  filters: BrowseQuery;
  /** True when any filter beyond Films / Series is set: the grid then shows filtered results instead of a quick list. */
  filtered: boolean;
  list: BrowseList;
  /** Seeds the "For you" picks, so every page of one visit comes from the same set. */
  salt: number;
  /** Tag of the signed-in user: "For you" lists held in this browser are theirs alone (lib/foryou-held.ts). */
  owner: string;
  /** First page from the server: of the filtered results when filtered, otherwise of the quick list. */
  first: Page | null;
  /** "For you" only: the server's ranking of page 1, still being worked out when the page is sent (it arrives in the same response). Null resolves to the grid asking for it itself. */
  firstStream?: Promise<Page | null> | null;
  genres: Record<BrowseType, Tag[]>;
  canFilterMine: boolean;
}

/** Number of filters set, not counting Films / Series. */
function countFilters(q: BrowseQuery) {
  return q.genres.length + (q.from || q.to ? 1 : 0) + q.people.length + q.companies.length + q.keywords.length + (q.sort !== "popular" ? 1 : 0) + (q.minRating ? 1 : 0) + (q.length ? 1 : 0) + (q.country ? 1 : 0) + (q.lang ? 1 : 0) + (q.mine ? 1 : 0);
}

/** The one list that is held between visits: For you, films and series together, no filters. */
const HELD_LIST = "l:all/foryou";
const readHeld = (owner: string): Held => { try { return parseHeld(localStorage.getItem(HELD_KEY), owner); } catch { return { owner }; } };
/** Storage first, cookie second: the server must never be told of a list that was not kept. */
function writeHeld(h: Held) {
  if (!h.owner) return;
  try { localStorage.setItem(HELD_KEY, JSON.stringify(h)); document.cookie = heldCookie(h); }
  catch { try { localStorage.removeItem(HELD_KEY); document.cookie = heldCookie({ owner: h.owner }); } catch { /* storage and cookies blocked: every visit ranks */ } }
}
/** How long the screen has been quiet before the next visit's list is prepared, and how many of its posters are fetched (a phone's first screen and a bit). */
const HELD_PAGES = 2; // a wide screen needs two at once; asked together they cost one ranking
const PREPARE_AFTER_MS = 4000, PREPARE_POSTERS = 12;

/**
 * The browse grid. Quick lists (Trending, Popular…) switch instantly on the client; detailed filters go through the URL
 * and the server. Either way every poster has one-tap Watched / To watch, and the grid keeps loading as you scroll.
 */
const SNAP = "tc:browse";
interface Snap { url: string; salt: number; list: BrowseList; type: BrowseType; pages: Record<string, Page>; y: number; t: number }

export default function Browse({ filters, filtered, list: initialList, salt: serverSalt, owner, first, firstStream, genres, canFilterMine }: BrowseProps) {
  const router = useRouter();
  // The "For you" seed. Kept in state (and in a snapshot while a title is open) so coming back never reshuffles the grid.
  const [salt, setSalt] = useState(serverSalt);
  const [routing, startRoute] = useTransition();
  // What the controls show: updated the instant you tap, then settled by the server's props when the transition ends.
  const [shownFilters, setShownFilters] = useOptimistic(filters);
  const navigate = (next: BrowseQuery) => {
    const s = toParams(next).toString();
    startRoute(() => { setShownFilters(next); router.replace(s ? `/?${s}` : "/", { scroll: false }); });
  };
  const [type, setType] = useState<BrowseType>(filters.type);
  const [list, setList] = useState<BrowseList>(initialList);
  // Only "For you" hides what you marked or skipped, and starts that way: it is the one list of suggestions for you.
  // Every other list (and filtered results) shows everything and only offers to hide marked titles; skipped ones are never hidden there.
  // Each choice is remembered on this device on its own (see `hideRule`).
  const [hideForYou, setHideForYou] = useState(true);
  const [hideMarked, setHideMarked] = useState(false);
  const forYouList = !filtered && list === "foryou";
  const hide = forYouList ? hideForYou : hideMarked;
  const rule = hideRule(forYouList, hide);
  const key = filtered ? `f:${toParams(filters)}` : `l:${type}/${list}`;

  const [pages, setPages] = useState<Record<string, Page>>(() => (first ? { [key]: first } : {}));
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");
  // Suggested directions, read off the watched history. Fetched after the grid, kept for the session.
  const [nudges, setNudges] = useState<Nudge[]>([]);
  const [nudgeRound, setNudgeRound] = useState(0);
  const [nudgeBusy, setNudgeBusy] = useState(false);
  const loadNudges = (round: number) => {
    setNudgeBusy(true);
    fetch(`/api/nudges?r=${round}`).then((r) => r.json()).then((j) => {
      const items = (j.items ?? []) as Nudge[];
      if (items.length) { setNudges(items); setNudgeRound(round); try { sessionStorage.setItem("tc:nudges", JSON.stringify({ round, items })); } catch { /* ignore */ } }
    }).catch(() => {}).finally(() => setNudgeBusy(false));
  };
  useEffect(() => {
    if (list !== "foryou") return;
    try {
      const c = JSON.parse(sessionStorage.getItem("tc:nudges") || "null");
      if (c && Array.isArray(c.items)) { setNudges(c.items); setNudgeRound(c.round ?? 0); return; }
    } catch { /* ignore */ }
    // Suggestions are decoration: asked once the grid has had a moment to load, so they never compete with it.
    const t = setTimeout(() => loadNudges(0), 1500);
    return () => clearTimeout(t);
  }, [list]);
  const seq = useRef(0);
  const { marked, skipped } = useLib();
  const [seen] = useState(() => marked());
  // Titles you looked at on earlier visits and scrolled past without a mark are shown less and less often.
  // Snapshotted once, so what you scroll past now only takes effect on your next visit and the grid never shifts under you.
  // The dice are seeded once per mount, not from the `salt` prop: every mark refreshes the page on the server, which hands
  // down a new salt, and re-rolling then would make passed-over titles pop out of the grid under your thumb.
  const [fadeSeed, setFadeSeed] = useState(serverSalt);
  const [passed, setPassed] = useState<Passed>(() => new Map());
  useLayoutEffect(() => { setPassed(loadPassed()); }, []);
  useEffect(() => {
    try {
      if (localStorage.getItem("typecast.hide") === "0") setHideForYou(false);
      if (localStorage.getItem("typecast.hide.marked") === "1") setHideMarked(true);
    } catch { /* storage unavailable */ }
  }, []);
  const setHide = (v: boolean) => {
    (forYouList ? setHideForYou : setHideMarked)(v); autoRuns.current = 0;
    try { localStorage.setItem(forYouList ? "typecast.hide" : "typecast.hide.marked", v ? "1" : "0"); } catch { /* storage unavailable */ }
  };
  const autoRuns = useRef(0);

  // Opening a title (popup, or the full page if the popup is bypassed) can rebuild this page on the way back. Snapshot the
  // seed, loaded pages and scroll when a title is tapped, and put them back on the next mount for the same URL.
  const live = useRef({ salt, list, type, pages: {} as Record<string, Page> });
  live.current = { salt, list, type, pages };
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.closest?.('a[href^="/title/"]')) return;
      const c = live.current;
      const snap: Snap = { url: location.pathname + location.search, salt: c.salt, list: c.list, type: c.type, pages: c.pages, y: window.scrollY, t: Date.now() };
      try { sessionStorage.setItem(SNAP, JSON.stringify(snap)); } catch { /* storage unavailable or full */ }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  const restored = useRef(false);
  useLayoutEffect(() => {
    let snap: Snap | null = null;
    try { const raw = sessionStorage.getItem(SNAP); if (raw) { snap = JSON.parse(raw); sessionStorage.removeItem(SNAP); } } catch { /* ignore */ }
    if (!snap || snap.url !== location.pathname + location.search || Date.now() - snap.t > 30 * 60_000) return;
    const s = snap;
    restored.current = true;
    setSalt(s.salt); setFadeSeed(s.salt); setList(s.list); setType(s.type); setPages((p) => ({ ...p, ...s.pages }));
    const t0 = Date.now();
    const step = () => {
      const room = document.documentElement.scrollHeight - window.innerHeight;
      if (room >= s.y || Date.now() - t0 > 2000) { window.scrollTo({ top: Math.min(s.y, Math.max(room, 0)), behavior: "instant" as ScrollBehavior }); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, []);

  // A For you list this browser already holds goes up before the first paint of the grid: no ranking, and its posters are in the browser cache.
  const usedHeld = useRef(false);
  useLayoutEffect(() => {
    if (key !== HELD_LIST || pages[key]) return;
    const l = heldFor(readHeld(owner), serverSalt);
    if (!l) return;
    usedHeld.current = true;
    setPages((p) => (p[HELD_LIST] ? p : { ...p, [HELD_LIST]: l.page }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Remember the list on screen for a reopen soon after, then prepare the next visit's list and posters once this screen is quiet.
  const heldPage = salt === serverSalt && pages[HELD_LIST]?.page <= HELD_PAGES ? pages[HELD_LIST] : null;
  useEffect(() => {
    if (key !== HELD_LIST || !heldPage) return;
    const was = readHeld(owner);
    const l = heldFor(was, salt);
    if (!l || l !== was.cur || l.page.page < heldPage.page) writeHeld(showing(was, { salt, t: l?.t ?? Date.now(), page: heldPage }));
  }, [key, heldPage, salt, owner]);
  const listed = key === HELD_LIST && !!pages[HELD_LIST];
  useEffect(() => {
    if (!listed || !owner) return;
    const t = setTimeout(async () => {
      // Already prepared, or the server is saving CPU: the next visit then ranks as it opens.
      if (readHeld(owner).next || levelFromCookie(document.cookie) !== "ok") return;
      const s = Math.floor(Math.random() * 1e9) + 1;
      const get = async (n: number): Promise<Page | null> => { const r = await fetch(`/api/browse?list=foryou&type=all&page=${n}&salt=${s}`, { priority: "low" }); return r.ok ? r.json() : null; };
      try {
        const a = await get(1);
        if (!a?.items?.length) return;
        const b = a.more ? await get(2).catch(() => null) : null; // sliced from the ranking just made
        const have = new Set(a.items.map((i) => i.key));
        const page: Page = b ? { ...a, page: 2, more: b.more, items: [...a.items, ...b.items.filter((i) => !have.has(i.key))] } : { ...a, page: 1 };
        writeHeld({ ...readHeld(owner), next: { salt: s, t: Date.now(), page } });
        if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
        const p = loadPassed();
        for (const i of page.items.filter((x) => x.poster && !faded(p, x.key, s)).slice(0, PREPARE_POSTERS)) { const im = new Image(); im.fetchPriority = "low"; im.src = img(i.poster, "w342"); }
      } catch { /* offline or a hiccup: the next visit ranks as it opens */ }
    }, PREPARE_AFTER_MS);
    return () => clearTimeout(t);
  }, [listed, owner]);

  // Keep this visit's For you shuffle for 10 minutes, so a refresh soon after shows the same picks at once (lib/foryou-salt.ts).
  useEffect(() => {
    if (list !== "foryou" || filtered) return;
    try { if (keptSalt(document.cookie.match(/(?:^|; )tc_fy=(\d+)/)?.[1]) !== salt) document.cookie = saltCookie(salt); } catch { /* cookies blocked */ }
  }, [list, salt, filtered]);
  // A refresh of "For you" that reshuffled the grid leaves the old scroll position pointing at nothing familiar: start at the top.
  // A refresh within the kept 10 minutes shows the same picks, so the usual scroll restore applies.
  // Flags the page so ScrollKeeper (which would put you back) stands down, and stops the browser's own restore.
  useLayoutEffect(() => {
    if (restored.current || initialList !== "foryou") return;
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type !== "reload") return;
    if (keptSalt(document.cookie.match(/(?:^|; )tc_fy=(\d+)/)?.[1]) === serverSalt) return; // same picks as before the refresh
    document.documentElement.dataset.freshView = "1";
    const prev = history.scrollRestoration;
    try { history.scrollRestoration = "manual"; } catch { /* unsupported */ }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    return () => { delete document.documentElement.dataset.freshView; try { history.scrollRestoration = prev; } catch { /* unsupported */ } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Whenever the grid's content changes (list, type, filters, search or "For you" seed), start again from the top.
  // A snapshot restore is not a content change: it brings its own scroll position back.
  const view = `${key}|${salt}`;
  const lastView = useRef(view);
  useEffect(() => {
    if (lastView.current === view) return;
    lastView.current = view;
    if (restored.current) { restored.current = false; return; }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [view]);

  // Filter changes arrive as new server props: adopt the server's first page and type.
  // `first` belongs to what the server rendered (its list / type / filters), not to whatever list is picked on the client since:
  // filing it under the current `key` showed the old list's titles under the new tab until the fetch landed (a double switch).
  const serverKey = filtered ? `f:${toParams(filters)}` : `l:${filters.type}/${initialList}`;
  useEffect(() => { if (first) setPages((p) => (p[serverKey] ? p : { ...p, [serverKey]: first })); }, [serverKey, first]);
  useEffect(() => { setType(filters.type); }, [filters.type]);

  const url = useCallback((page: number) => filtered
    ? `/api/discover?${toParams(filters)}&page=${page}`
    : `/api/browse?list=${list}&type=${type}&page=${page}&salt=${salt}`, [filtered, filters, list, type, salt]);

  const load = useCallback(async (page: number) => {
    const mine = ++seq.current; const k = key;
    setState("loading");
    try {
      const r = await fetch(url(page)); const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Could not load titles.");
      if (mine !== seq.current) return;
      const more = "more" in j ? j.more : j.page < j.totalPages;
      setPages((p) => {
        const prev = page > 1 ? p[k] : undefined;
        const have = new Set(prev?.items.map((i) => i.key));
        return { ...p, [k]: { items: [...(prev?.items ?? []), ...(j.items as BrowseItem[]).filter((i) => !have.has(i.key))], page, more, notice: j.notice ?? prev?.notice } };
      });
      setState("idle");
    } catch (e) { if (mine === seq.current) { setError((e as Error).message); setState("error"); } }
  }, [key, url]);

  const data = pages[key] ?? (filtered ? first : null);
  // Load a quick list the first time it is picked; filtered results come from the server.
  const streamed = useRef(false);
  useEffect(() => {
    if (usedHeld.current) { usedHeld.current = false; return; } // the held list went up in the layout effect; this first run still sees none
    if (!pages[key] && !(filtered && first)) {
      if (firstStream && !streamed.current && key === serverKey) {
        // The server is already ranking this very list: wait for it (the grid shows its skeleton) instead of asking again; if it has nothing, ask.
        streamed.current = true;
        const mine = ++seq.current;
        setState("loading");
        firstStream.then((pg) => {
          if (pg) setPages((p) => (p[serverKey] ? p : { ...p, [serverKey]: pg }));
          if (mine !== seq.current) return;
          if (pg) setState("idle"); else load(1);
        }, () => { if (mine === seq.current) load(1); });
      } else load(1);
    }
    else { seq.current++; setState("idle"); }
    // Deliberately keyed on `key` only: load/pages/first change on every fetch and must not retrigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  function setUrl(p: Record<string, string | null>) {
    const u = new URL(window.location.href);
    for (const [k, v] of Object.entries(p)) { if (v) u.searchParams.set(k, v); else u.searchParams.delete(k); }
    window.history.replaceState(window.history.state, "", u);
  }
  function chooseList(l: BrowseList) {
    setList(l);
    // Picking a list while filters are set drops the filters and shows that list.
    if (filtered) { const q = new URLSearchParams({ list: l }); if (type !== "all") q.set("type", type); startRoute(() => router.replace(`/?${q}`, { scroll: false })); return; }
    setUrl({ list: l });
  }
  function chooseType(t: BrowseType) {
    if (t === type) return;
    // With filters set the server runs the search again. Genre ids differ between films and series, so they are translated.
    if (filtered) { navigate({ ...filters, type: t, genres: convertGenres(filters.genres, type, t), length: t === "tv" ? "" : filters.length }); return; }
    setType(t); setUrl({ type: t === "all" ? null : t });
  }

  const sentinel = useRef<HTMLDivElement>(null);
  const more = useCallback(() => { if (data?.more && state === "idle") load(data.page + 1); }, [data, state, load]);
  useEffect(() => {
    const el = sentinel.current; if (!el) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) more(); }, { rootMargin: "600px" });
    io.observe(el); return () => io.disconnect();
  }, [more]);

  const shown = (data?.items ?? []).filter((i) => !((rule.marked && seen.has(i.key)) || (rule.skipped && skipped.has(i.key)) || (rule.faded && faded(passed, i.key, fadeSeed))));
  const hiddenCount = (data?.items.length ?? 0) - shown.length;
  // Outside For you, the note only appears when there is something marked in the list to hide.
  const markedShown = !forYouList && !hide ? shown.filter((i) => seen.has(i.key)).length : 0;

  // Hidden titles leave gaps, so keep fetching until the screen is full (a few pages at most, then the scroll takes over).
  useEffect(() => { autoRuns.current = 0; }, [key]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !el.offsetParent || !data?.more || state !== "idle" || autoRuns.current >= 8) return;
    if (el.getBoundingClientRect().top < window.innerHeight + 600) { autoRuns.current++; load(data.page + 1); }
  }, [data, state, shown.length, load]);
  const n = countFilters(shownFilters);
  const vType = filtered ? shownFilters.type : type;

  return (
    <section aria-label="Browse">
      {(
        <div className="chips scroll" role="group" aria-label="List">
          {LISTS.map((l) => <button key={l.k} type="button" className="chip" aria-pressed={!filtered && list === l.k} onClick={() => chooseList(l.k)}>{type === "tv" && l.tv ? l.tv : type === "all" && l.tv ? `${l.label} / ${l.tv}` : l.label}</button>)}
        </div>
      )}
      {list === "foryou" && nudges.length > 0 && (
        <p className="nudge small muted" aria-label="Other directions">
          Try:{" "}
          {nudges.map((d) => (
            <button key={d.id} type="button" className="nudge-b" title={d.why} onClick={() => { const s = toParams({ ...filters, type, ...d.patch }).toString(); startRoute(() => router.replace(`/?${s}`, { scroll: false })); }}>{d.label}</button>
          ))}
          <button type="button" className="nudge-b" aria-label="Show other suggestions" title="Show other suggestions" disabled={nudgeBusy} onClick={() => loadNudges(nudgeRound + 1)} style={{ opacity: nudgeBusy ? 0.5 : 1 }}>
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style={{ verticalAlign: "-2px" }}><path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </p>
      )}
      <div className="bz-bar">
        <div className="seg" role="group" aria-label="Type">
          {(["all", "movie", "tv"] as BrowseType[]).map((t) => <button key={t} type="button" aria-pressed={vType === t} onClick={() => chooseType(t)}>{t === "all" ? "Both" : t === "movie" ? "Films" : "Series"}</button>)}
        </div>
        <FilterPopover label="Filters" title="Browse filters" count={n} align="left" width={560}>
          <BrowseFilters q={{ ...shownFilters, type: vType }} genres={genres[vType]} canFilterMine={canFilterMine} active={filtered} pending={routing} onChange={navigate} />
        </FilterPopover>
        {/* Sorting belongs to filtered results; a quick list (For you, Trending…) has its own order, so the control would only mislead there. */}
        {filtered && <label className="pillsel" title="Sort order">
          <svg className="pill-i" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 4v16m0 0-3-3m3 3 3-3M16 20V4m0 0-3 3m3-3 3 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <select aria-label="Sort by" value={shownFilters.sort} onChange={(e) => navigate({ ...filters, type, sort: e.target.value as Sort })}>
            {SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>}
      </div>
      {/* Quiet, and only when it has something to say: what is being left out, and the one tap that brings it back. */}
      {forYouList ? (hiddenCount > 0 || !hide) && (
        <p className="small muted hid-note">
          {hide ? `${hiddenCount} hidden: you already marked or skipped ${hiddenCount === 1 ? "it" : "them"}.` : "Including titles you marked or skipped."}{" "}
          <button type="button" className="linkish" aria-pressed={!hide} onClick={() => setHide(!hide)}>{hide ? "Show" : "Hide again"}</button>
        </p>
      ) : (hiddenCount > 0 || markedShown > 0) && (
        <p className="small muted hid-note">
          {hide ? `${hiddenCount} hidden: you already marked ${hiddenCount === 1 ? "it" : "them"}.` : `${markedShown} ${markedShown === 1 ? "is" : "are"} already in your library.`}{" "}
          <button type="button" className="linkish" aria-pressed={hide} onClick={() => setHide(!hide)}>{hide ? "Show" : "Hide marked"}</button>
        </p>
      )}
      {filtered && <h2>{routing ? <span><span className="spin" />Updating</span> : "Filtered results"}</h2>}
      {data?.notice && <p className="small muted" style={{ margin: "8px 0 0" }}>{data.notice}</p>}

      {shown.length > 0 && <ul className="grid">{shown.map((it) => <PassedCell key={it.key} k={it.key} track={rule.faded}><Poster it={it} skippable /></PassedCell>)}</ul>}
      {state === "idle" && data && shown.length === 0 && (
        <p className="muted" style={{ marginTop: 20 }}>{hiddenCount ? "Everything loaded so far is hidden." : filtered ? "Nothing matches those filters. Try removing one." : "Nothing in this list."}</p>
      )}
      {state === "loading" && (data ? <p className="muted center" role="status"><span className="spin" aria-hidden="true" />Loading more…</p> : <ul className="grid">{Array.from({ length: 12 }, (_, i) => <li key={i}><div className="pc"><div className="pc-img sk" /></div></li>)}</ul>)}
      {state === "error" && <p className="err" style={{ marginTop: 16 }}>{error} <button className="btn sm" onClick={() => load(data ? data.page + 1 : 1)}>Try again</button></p>}
      {state === "idle" && data?.more && <div className="center"><button className="btn" onClick={more}>Load more</button></div>}
      <div ref={sentinel} aria-hidden="true" />
    </section>
  );
}

export function Poster({ it, sub, skippable }: { it: BrowseItem; sub?: string; skippable?: boolean }) {
  const { get, skip } = useLib();
  const s = get(it.key)?.status, fresh = get(it.key)?.fresh;
  return (
    <div className={`pc${s ? ` is-${s}` : ""}`}>
      <div className="pc-art" title={it.why}>
        <TitleLink k={it.key} it={it} tabIndex={-1} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {it.poster ? <img className="pc-img" src={img(it.poster, "w342")} alt="" loading="lazy" decoding="async" /> : <span className="pc-img ph"><span>{it.title}</span></span>}
        </TitleLink>
        {s === "watching" && (fresh ? <span className="pc-flag newep" data-testid="new-ep">{newEpLabel({ season: fresh === "season" })}</span> : <span className="pc-flag">{STATUS_LABEL.watching}</span>)}
        {s === "partial" && <span className="pc-flag partial">{STATUS_LABEL.partial}</span>}
        {skippable && !s && <button type="button" className="pc-x" onClick={() => skip(it)} aria-label={`Not interested in ${it.title}`} title="Not interested"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg></button>}
        <QuickMark it={it} />
        <RelatedButton it={it} />
      </div>
      <span className="pc-gl"><GlimpseButton spec={titleSpec(it)} /></span>
      <TitleLink k={it.key} it={it} className="pc-link">
        <span className="pc-t" title={it.title}>{it.title}</span>
        <span className="pc-s"><KindIcon type={it.type} />{sub ?? (it.due ? <>{dueLabel(it.due)}</> : <>{it.year || "TBA"}<ImdbRate k={it.key} lead=" · " /></>)}</span>
      </TitleLink>
    </div>
  );
}
