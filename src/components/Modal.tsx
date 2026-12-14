"use client";
import { lockScroll } from "@/lib/scroll-lock";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ComponentProps } from "react";
import { PersonSkeleton, TitleSkeleton } from "./Skeletons";
import { href, img, typeLabel } from "@/lib/img";
import { PopupTrail } from "./Trail";
import { useLibItems } from "./LibItems";
import { useLib } from "./cast/LibState";
import StatusControls from "./StatusControls";
import NewEpPill from "./NewEp";
import { NoteSlot } from "./NoteBox";
import { newEpDetail } from "@/lib/new-episode";
import type { Item, MediaType } from "@/lib/types";
import { jumpBy, relabel, showTrail, trailStart, visit } from "@/lib/trail";

const InModal = createContext(false);
/** The title whose page this link sits on; passed along so the next popup can say where it was opened from. */
const FromTitle = createContext<{ key: string; name: string; year?: string | number } | null>(null);
export function FromProvider({ k, name, year, children }: { k: string; name: string; year?: string | number; children: React.ReactNode }) {
  return <FromTitle.Provider value={{ key: k, name, year }}>{children}</FromTitle.Provider>;
}

/**
 * A link to a title page. Titles open as a popup over whatever page you are on (see app/(app)/@modal), so it never scrolls
 * the page behind. Inside the popup each title is a new history entry, so the popup's Back / Forward buttons walk through them
 * and Close returns to the page you came from. Prefetching is off on purpose: a prefetched entry can be reused without the "opened from this page" context, and the click then opens the full page instead of the popup.
 */
/** What the popup can show before its details arrive: the title and poster of the thing you just tapped. */
type Peek = { title: string; year?: string | number; poster?: string | null; src?: string };
const peeked = new Map<string, Peek>();

/** The person whose credits these links are (a filmography, or an actor's row): the title then opens showing their part in it. */
const FromPerson = createContext<number | null>(null);
export function PersonProvider({ id, children }: { id: number; children: React.ReactNode }) {
  return <FromPerson.Provider value={id}>{children}</FromPerson.Provider>;
}

export function TitleLink({ k, it, ep, onClick, ...rest }: { k: string; it?: Peek; /** Open the popup with this episode opened and in view (Episodes reads `?ep=S.E`). */ ep?: { s: number; e: number } } & Omit<ComponentProps<typeof Link>, "href" | "replace" | "scroll" | "prefetch">) {
  const from = useContext(FromTitle);
  const person = useContext(FromPerson);
  const inModal = useContext(InModal);
  const q = new URLSearchParams(from && from.key !== k ? { from: from.key, fn: from.name } : {});
  if (person) q.set("p", String(person));
  if (ep) q.set("ep", `${ep.s}.${ep.e}`);
  const qs = q.toString();
  const url = qs ? `${href(k)}?${qs}` : href(k);
  // Reuse the poster image already on screen (an exact cache hit) so the popup has art the moment it opens.
  const remember = (el: HTMLElement) => { if (it) peeked.set(k, { title: it.title, year: it.year, poster: it.poster, src: el.querySelector("img")?.currentSrc || undefined }); };
  return <Link href={url} scroll={false} prefetch={false}
    onClick={(e) => { remember(e.currentTarget); onClick?.(e); if (!inModal && plainClick(e)) setPending({ kind: "title", k }); }} {...rest} />;
}

/** The popup's loading state: the title and poster you tapped (when known) over placeholders for the rest. */
export function ModalLoading() {
  const m = /^\/title\/(movie|tv)\/(\d+)/.exec(usePathname());
  return m ? <TitleEarly k={`${m[1]}:${m[2]}`} /> : <TitleSkeleton />;
}

/**
 * Everything the app already knows about a title, shown the moment it is tapped while its details load: the title and poster you tapped
 * (or the library's), and for a title in your library your own part of the page, working: its status and stars, a New episode pill, your note.
 * Placeholders stand where where-to-watch and the place card will be, so the "Your list" card does not move when the page lands.
 */
function TitleEarly({ k }: { k: string }) {
  const rows = useLibItems();
  const { get } = useLib();
  const [type, id] = k.split(":") as [MediaType, string];
  const row = rows?.find((l) => l.key === k) ?? null;
  const p = peeked.get(k);
  const title = p?.title ?? row?.title;
  const year = p?.year ?? row?.year;
  const poster = p?.poster ?? row?.poster ?? null;
  const live = get(k);
  // The layout's rows can be a step behind the marks (they refresh on the next navigation): the marks win, and a rating they say is gone is not shown.
  const mine = row && live ? { ...row, status: live.status, priority: live.priority, rating: live.rich ? row.rating : 0 } : null;
  const item: Item | null = title ? { key: k, type, id: +id, title, year: String(year ?? ""), poster } : null;
  const inMiddle = live?.status === "watching" || live?.status === "partial";
  const fresh = mine?.newEp && live?.fresh;
  return (
    <TitleSkeleton title={title} poster={p?.src || (poster ? img(poster, "w185") : undefined)} sub={title ? [year, typeLabel(type)].filter(Boolean).join(" · ") : undefined}
      head={fresh ? <div style={{ margin: "4px 0 2px" }}><NewEpPill k={k} detail={newEpDetail(mine.newEp!)} /></div> : null}
      before={<>
        {!inMiddle && <div className="sh-where" aria-hidden="true"><span className="sk-b" style={{ width: 190, height: 24 }} /></div>}
        {type === "tv" && <div className="ps-card sk-b" aria-hidden="true" style={{ height: 58, border: 0 }} />}
      </>}
      marks={item ? <>
        <section className="mark-card" aria-label="Your list"><StatusControls item={item} lib={mine} /></section>
        <NoteSlot type={type} id={+id} initial={mine?.note ?? ""} at="top" />
      </> : undefined} />
  );
}

/** What the popup can show before a person's page arrives: the name and photo of whoever you tapped. */
type PersonPeek = { name: string; photo?: string | null; src?: string };
const peekedPeople = new Map<string, PersonPeek>();

/**
 * Links do not prefetch, so after a tap nothing can render until the server answers. A tap therefore opens a stand-in popup (frame plus
 * the skeleton from the tapped poster) at once; PendingPopup removes it when the real popup's route lands, and Modal takes over without replaying the entrance.
 */
type Pending = { kind: "title" | "person"; k: string } | null;
let pending: Pending = null;
let handoff = false;
const subs = new Set<() => void>();
const setPending = (p: Pending) => { pending = p; subs.forEach((f) => f()); };
const plainClick = (e: React.MouseEvent) => !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

export function PendingPopup() {
  const path = usePathname();
  const p = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => pending, () => null);
  const popup = isPopupPath(path);
  useEffect(() => { if (popup && pending) setPending(null); }, [popup, path]);
  useEffect(() => {
    if (!p) return;
    const t = setTimeout(() => setPending(null), 10000);
    return () => clearTimeout(t);
  }, [p]);
  useEffect(() => { if (p && !popup) handoff = true; }, [p, popup]);
  if (!p || popup) return null;
  const m = p.kind === "title" ? /^(movie|tv):(\d+)$/.exec(p.k) : null;
  const pp = p.kind === "person" ? peekedPeople.get(p.k) : undefined;
  return (
    <div className="modal">
      <div className="sheet" style={{ overflow: "hidden" }}>
        <div className="sheet-bar" aria-hidden="true">
          <div className="sheet-nav"><button type="button" className="back strong" disabled tabIndex={-1}><span aria-hidden="true">&#8249;</span></button><button type="button" className="back strong" disabled tabIndex={-1}><span aria-hidden="true">&#8250;</span></button></div>
          <div className="sheet-nav"><span className="small">Full page</span><button type="button" className="back" disabled tabIndex={-1}><span aria-hidden="true">&#215;</span> Close</button></div>
        </div>
        <div className="sheet-body">
          {p.kind === "title" && m
            ? <TitleEarly k={p.k} />
            : <PersonSkeleton name={pp?.name} photo={pp?.src || (pp?.photo ? img(pp.photo, "w185") : undefined)} />}
        </div>
      </div>
    </div>
  );
}

/** A link to a person. Same rules as TitleLink: opens the popup over the current page, never scrolls it, never prefetches. */
export function PersonLink({ pid, it, onClick, ...rest }: { pid: number | string; it?: { name: string; photo?: string | null } } & Omit<ComponentProps<typeof Link>, "href" | "replace" | "scroll" | "prefetch">) {
  const from = useContext(FromTitle);
  const inModal = useContext(InModal);
  // Opened from a title: carry it along so the person's images button can start with them in that title.
  const q = from ? `?pf=${encodeURIComponent(from.key)}&pn=${encodeURIComponent(from.name.slice(0, 200))}${from.year ? `&py=${encodeURIComponent(String(from.year))}` : ""}` : "";
  const remember = (el: HTMLElement) => { if (it) peekedPeople.set(String(pid), { name: it.name, photo: it.photo, src: el.querySelector("img")?.currentSrc || undefined }); };
  return <Link href={`/person/${pid}${q}`} scroll={false} prefetch={false}
    onClick={(e) => { remember(e.currentTarget); onClick?.(e); if (!inModal && plainClick(e)) setPending({ kind: "person", k: String(pid) }); }} {...rest} />;
}

/** The popup's loading state for a person. */
export function PersonModalLoading() {
  const m = /^\/person\/(\d+)/.exec(usePathname());
  const p = m ? peekedPeople.get(m[1]) : undefined;
  return <PersonSkeleton name={p?.name} photo={p?.src || (p?.photo ? img(p.photo, "w185") : undefined)} />;
}

/** Titles and people open as popups; every other path is a page that can sit underneath one. */
const isPopupPath = (p: string) => /^\/(title|person)(\/|$)/.test(p);

const BG = "tc:bg";
const safe = <T,>(f: () => T, d: T): T => { try { return f(); } catch { return d; } };

/** Set by RestorePopup: the title or person URL to open as a popup once the page underneath is on screen (see BgTracker). */
let restoreTo: string | null = null;

/**
 * Remembers the last page that was not a title or person, so a refresh on a popup can put the popup back over that page.
 * It also finishes that restore: it lives in the layout, so it survives the navigation RestorePopup starts, and opens the popup
 * once the page underneath has landed. (Two router calls in one tick do not work: the second supersedes the first.)
 */
export function BgTracker() {
  const path = usePathname();
  const sp = useSearchParams();
  const router = useRouter();
  useEffect(() => {
    if (isPopupPath(path)) return;
    if (restoreTo) { const to = restoreTo; restoreTo = null; router.push(to, { scroll: false }); return; }
    const q = sp.toString();
    safe(() => sessionStorage.setItem(BG, path + (q ? `?${q}` : "")), undefined);
  }, [path, sp, router]);
  return null;
}

/**
 * Wraps the full title or person page. A hard load (refresh, shared link) of one would otherwise show the bare page; instead it
 * replays the original navigation: go to the page that was underneath, then open it as a popup again.
 * "Open full page" adds ?full=1 to skip this.
 */
export function RestorePopup({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const u = new URL(window.location.href);
    if (u.searchParams.has("full")) { setShow(true); return; }
    const bg = safe(() => sessionStorage.getItem(BG), null);
    // A shared link opened cold has no page it was opened over: show the title as a normal full page, not a popup floating over an empty Browse.
    if (!bg || isPopupPath(bg)) { setShow(true); return; }
    restoreTo = u.pathname + u.search;
    router.replace(bg && !isPopupPath(bg) ? bg : "/", { scroll: false });
    // If the page underneath never lands (this component is still mounted), show the full page itself rather than "Loading details" forever.
    const t = setTimeout(() => { restoreTo = null; setShow(true); }, 4000);
    return () => clearTimeout(t);
  }, [router]);
  return show ? <>{children}</> : <p className="muted" style={{ margin: "28px 0" }}><span className="spin" />Loading details</p>;
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';

/** "Opened from X" line at the top of a popup; X goes back to that title. */
export function OpenedFrom({ k, name }: { k: string; name: string }) {
  return <p className="small" style={{ margin: "6px 0 0" }}>Opened from <TitleLink k={k}><b>{name}</b></TitleLink></p>;
}

const FALLBACK = new Set(["Title", "Person"]);
/** The name a trail crumb shows: what the tap remembered about the title or person, else a stand-in until the heading renders. */
function labelFor(path: string): string {
  const t = /^\/title\/(movie|tv)\/(\d+)/.exec(path);
  if (t) return peeked.get(`${t[1]}:${t[2]}`)?.title || "Title";
  const p = /^\/person\/(\d+)/.exec(path);
  return (p && peekedPeople.get(p[1])?.name) || "Person";
}

/** The popup frame for title and person details. Close (button, Esc, tap outside) returns to the page underneath, untouched; Back / Forward step through the titles and people opened inside the popup. */
export function Modal({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const sp = params.toString();
  const from = params.get("from"), fn = params.get("fn");
  const here = path + (sp ? `?${sp}` : "");
  const box = useRef<HTMLDivElement>(null);
  const [hand] = useState(() => { const h = handoff; handoff = false; return h; });
  const [trail, setTrail] = useState(() => trailStart({ url: here, label: labelFor(path) }));
  const want = useRef<number | null>(null);
  const pos = { i: trail.i, n: trail.steps.length };
  // Back / Forward through the popup's own trail; Close jumps all the way back to the page underneath.
  const idx = useRef(0);
  const close = useCallback(() => { window.history.go(-(idx.current + 1)); }, []);

  // The popup's path (src/lib/trail.ts): each landing is the same step, one Back / Forward, a crumb jump, or a new step.
  useEffect(() => {
    const w = want.current; want.current = null;
    setTrail((t) => visit(t, { url: here, label: labelFor(path) }, w));
  }, [here, path]);
  useEffect(() => { idx.current = trail.i; }, [trail.i]);
  // A title or person opened without a known name gets it from the heading once that renders.
  useEffect(() => {
    const body = box.current?.querySelector(".sheet-body");
    if (!body) return;
    const read = () => {
      const h = body.querySelector("h1");
      const name = h ? [...h.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("") : "";
      if (name.trim()) setTrail((t) => (FALLBACK.has(t.steps[t.i]?.label) ? relabel(t, name) : t));
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(body, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, [path]);
  const jump = useCallback((to: number) => {
    const by = jumpBy(trail, to);
    if (!by) return;
    want.current = to;
    window.history.go(by);
  }, [trail]);

  useEffect(() => {
    const was = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    const unlock = lockScroll();
    return () => { unlock(); if (was && document.contains(was)) was.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => { box.current?.querySelector(".sheet")?.scrollTo({ top: 0 }); }, [path]);
  // Publish the popup bar's real height as --bar-h so sticky rows inside (an open cast member) pin exactly below it.
  useEffect(() => {
    const sheet = box.current?.querySelector<HTMLElement>(".sheet");
    const bar = sheet?.querySelector<HTMLElement>(".sheet-bar");
    if (!sheet || !bar) return;
    const set = () => sheet.style.setProperty("--bar-h", `${bar.getBoundingClientRect().height - 1}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(bar);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = box.current; if (!el) return;
      if (e.key === "Escape" && !(e.target as HTMLElement).closest("input,textarea,select")) { e.preventDefault(); close(); }
      if (e.key === "Tab") {
        const f = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1], at = document.activeElement;
        if (e.shiftKey && (at === first || at === el)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", key); return () => document.removeEventListener("keydown", key);
  }, [close]);

  return (
    <InModal.Provider value>
      <div ref={box} className={hand ? "modal handoff" : "modal"} role="dialog" aria-modal="true" aria-label={(() => { const l = trail.steps[trail.i]?.label; return l && !FALLBACK.has(l) ? l : path.startsWith("/person") ? "Person details" : "Title details"; })()} tabIndex={-1} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
        <div className="sheet">
          <div className="sheet-bar">
            {/* With nowhere to go back or forward the arrows are hidden, not shown greyed out. */}
            <div className="sheet-nav">
              {pos.n > 1 && <>
                <button type="button" className="back strong" disabled={pos.i === 0} onClick={() => router.back()} aria-label="Back"><span aria-hidden="true">&#8249;</span></button>
                <button type="button" className="back strong" disabled={pos.i >= pos.n - 1} onClick={() => router.forward()} aria-label="Forward"><span aria-hidden="true">&#8250;</span></button>
              </>}
            </div>
            <div className="sheet-nav">
              {/* A plain link on purpose: it loads the full page instead of opening another popup. */}
              <a className="small" href={`${path}?${new URLSearchParams([...params.entries(), ["full", "1"]])}`}>Full page</a>
              <button type="button" className="back" onClick={close} aria-label="Close"><span aria-hidden="true">&#215;</span> Close</button>
            </div>
            {showTrail(trail) && <PopupTrail trail={trail} onJump={jump} />}
          </div>
          <div className="sheet-body">
            {/* Rendered by the frame from the URL, so it is there from the first paint and the content below never shifts when it loads. */}
            {from && fn && /^(movie|tv):\d+$/.test(from) && <OpenedFrom k={from} name={fn.slice(0, 200)} />}
            {children}
          </div>
        </div>
      </div>
    </InModal.Provider>
  );
}
