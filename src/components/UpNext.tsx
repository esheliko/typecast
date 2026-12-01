"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { readUi, saveUi, type UiPrefs } from "@/lib/ui-prefs";
import { TitleLink } from "./Modal";
import Collapse from "./Collapse";
import { img } from "@/lib/img";
import { newEpLabel } from "@/lib/new-episode";
import { bySource, onYourServices, SOURCES, type Pick, type Source } from "@/lib/upnext";
import { KINDS, mixed, ofKind, type Kind } from "@/lib/kind";
import { KindSeg } from "./KindSeg";
import { useLib } from "./cast/LibState";
import { ResumeButton } from "./ResumeSheet";
import { NextEpButton } from "./NextEp";

const SHOW = 16;
const SNOOZE_KEY = "typecast:upnext-snoozed";
const SNOOZE_MS = 30 * 24 * 3600 * 1000;

type Snoozed = Record<string, number>;
function loadSnoozed(now = Date.now()): Snoozed {
  try {
    const raw = JSON.parse(localStorage.getItem(SNOOZE_KEY) ?? "{}");
    return Object.fromEntries(Object.entries(raw ?? {}).filter(([, until]) => typeof until === "number" && until > now)) as Snoozed;
  } catch { return {}; }
}
function saveSnoozed(s: Snoozed) { try { localStorage.setItem(SNOOZE_KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }

/**
 * A swipeable strip of what to watch next, ranked on the server (see lib/upnext.ts). "Not now" hides a card on this device
 * for a month; the header can bring them back. Collapsible (remembered), so it never pushes the library down more than one slim row.
 */
/**
 * `services`: "yes" when the user picked streaming services and availability was looked up, "no" when they picked none
 * (the toggle is hidden), "pending" while the TMDB lookup is still streaming in, "failed" when it could not be done.
 */
export type ServicesState = "yes" | "no" | "pending" | "failed";

export default function UpNext({ picks: all, services, prefs }: { picks: Pick[]; services: ServicesState; prefs: UiPrefs }) {
  const base = all; // independent of the Library's Films / Series switch
  // Saved choices arrive from the server (cookie), so the first paint is already right: no open-then-close flash.
  const [kind, setKind] = useState<Kind>(prefs.unKind); // the strip has its own Films / Series choice
  const [closed, setClosed] = useState(prefs.unClosed);
  const [mineOnly, setMineOnly] = useState(prefs.unMine);
  const [src, setSrc] = useState<Source>(prefs.unSrc);
  const [snoozed, setSnoozed] = useState<Snoozed>({});
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set()); // "Next ✓" done here: the card says so until the server data catches up
  const [moved, setMoved] = useState<ReadonlySet<string>>(new Set()); // "Move to Partly watched" done here: hidden until the server data catches up
  const { mark } = useLib();
  // Only one of Watch next / Upcoming is open at a time: opening the other closes this one.
  useEffect(() => {
    const on = (e: Event) => { if ((e as CustomEvent).detail !== "next") { saveUi({ unClosed: true }); setClosed(true); } };
    window.addEventListener("lib-panel-open", on);
    return () => window.removeEventListener("lib-panel-open", on);
  }, []);
  useEffect(() => {
    setSnoozed(loadSnoozed());
    if (document.cookie.indexOf("tc_ui=") >= 0) setClosed(readUi().unClosed); // a cached render of this page may carry an older choice
    // One-time move of the old localStorage choices into the cookie (they had no effect on the server render).
    try {
      if (localStorage.getItem("typecast:upnext-closed") !== null && document.cookie.indexOf("tc_ui=") < 0) {
        const old = { unClosed: localStorage.getItem("typecast:upnext-closed") === "1", unMine: localStorage.getItem("typecast:upnext-mine") === "1" };
        saveUi(old); setClosed(old.unClosed); setMineOnly(old.unMine);
      }
    } catch { /* storage unavailable */ }
  }, []);
  const canFilter = services !== "no";
  const mine = canFilter && mineOnly;
  const kindPicks = ofKind(base, kind);
  const sourced = bySource(kindPicks, src);
  const picks = mine ? onYourServices(sourced) : sourced;
  const list = picks.filter((p) => !snoozed[p.key] && !moved.has(p.key)).slice(0, SHOW);
  const hidden = picks.filter((p) => snoozed[p.key]).length;
  if (!base.length) return null;
  const chooseSrc = (s: Source) => { setSrc(s); saveUi({ unSrc: s }); };
  const chooseKind = (k: Kind) => { setKind(k); saveUi({ unKind: k }); };
  const toggleMine = () => { saveUi({ unMine: !mineOnly }); setMineOnly(!mineOnly); };
  const empty = !mine ? (sourced.length ? "Nothing left to suggest: everything here is hidden for now." : src === "new" ? "No new picks right now. They come from titles you rated highly." : "Nothing from your library to suggest right now.")
    : services === "pending" ? "Checking where these stream…"
    : services === "failed" ? "Couldn't check your services just now. Try again in a moment."
    : "Nothing from your list is streaming on your services right now.";
  const toggle = () => { saveUi({ unClosed: !closed }); setClosed(!closed); if (closed) window.dispatchEvent(new CustomEvent("lib-panel-open", { detail: "next" })); };
  const snooze = (k: string) => { const s = { ...loadSnoozed(), [k]: Date.now() + SNOOZE_MS }; saveSnoozed(s); setSnoozed(s); };
  const toPartly = (p: Pick) => { setMoved((m) => new Set(m).add(p.key)); void mark(p, "partial"); };
  const restore = () => { saveSnoozed({}); setSnoozed({}); };
  return (
    <section className="upnext" aria-label="Watch next">
      <div className="upnext-bar">
        <button type="button" className="upnext-h" aria-expanded={!closed} aria-label={`Watch next, ${list.length}. ${closed ? "Show" : "Hide"}`} onClick={toggle}>
          <span className="upnext-k">Watch next</span>
          <span className="mono upnext-n">{list.length}</span>
          {closed && list.length > 0 && <span className="upnext-peek"><span>{list.slice(0, 3).map((p) => p.title).join(" · ")}</span></span>}
          <span className="upnext-caret" aria-hidden="true">›</span>
        </button>
      </div>
      <Collapse open={!closed}>
      <div className="upnext-tools">
        {(kind !== "all" || mixed(base)) && <div className="upnext-kind"><KindSeg value={kind} onChange={chooseKind} label="Watch next: films or series" /></div>}
        <div className="seg upnext-src" role="group" aria-label="Show picks from">{SOURCES.map(([k, text]) => <button key={k} type="button" aria-pressed={src === k} onClick={() => chooseSrc(k)}>{text}</button>)}</div>
        {/* Phones: the same two choices as compact menus so the whole row is one line (the segmented switches above are hidden there). */}
        {(kind !== "all" || mixed(base)) && <label className="upnext-sel upnext-kind-sel"><span className="sr-only">Watch next: films or series</span>
          <select value={kind} onChange={(e) => chooseKind(e.target.value as Kind)}>{KINDS.map(([k, text]) => <option key={k} value={k}>{text}</option>)}</select></label>}
        <label className="upnext-sel upnext-src-sel"><span className="sr-only">Show picks from</span>
          <select value={src} onChange={(e) => chooseSrc(e.target.value as Source)}>{SOURCES.map(([k, text]) => <option key={k} value={k}>{k === "both" ? "All picks" : text}</option>)}</select></label>
        {canFilter && <button type="button" className="chip upnext-mine" aria-pressed={mine} onClick={toggleMine} title="Only what you can stream tonight on the services you picked in Settings">On my services</button>}
        {hidden > 0 && <button type="button" className="upnext-restore" onClick={restore}>{hidden} hidden · bring back</button>}
      </div>
      {!list.length && <p className="muted upnext-empty">{empty}{mine && services === "yes" && <> <button type="button" className="upnext-restore" onClick={toggleMine}>Show everything</button></>}</p>}
      {list.length > 0 && (
        <ul className="upnext-strip">
          {list.map((p) => (
            <li key={p.key} className={`upnext-card k-${p.kind}`}>
              <TitleLink className="upnext-link" k={p.key} it={p}>
                <span className="upnext-art">
                  {p.poster
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img className="upnext-poster" src={img(p.poster, "w185")} alt="" loading="lazy" decoding="async" />
                    : <span className="upnext-poster" />}
                  {p.kind === "discover" && <span className="upnext-badge">New pick</span>}
                  {p.kind === "new-eps" && <span className="upnext-badge">{p.fresh ? newEpLabel({ season: p.fresh === "season" }) : "New eps"}</span>}
                  {p.tag && <span className="upnext-svc">{p.tag}</span>}
                </span>
                <span className="upnext-t" title={p.title}>{p.title}</span>
                {!p.go && !p.resume && <span className="upnext-w">{p.why}</span>}
                {!p.go && p.length && <span className="mono upnext-len">{p.length}</span>}
              </TitleLink>
              {/* A continue card: the text line sits outside the popup link so it can hold a second link (never an anchor inside an anchor). Same one or two lines. */}
              {p.go && <span className="upnext-w">{ticked.has(p.key) ? "Marked watched ✓" : <>{p.why} <Link className="upnext-go" href={p.go}>{p.cta ?? "Continue"}</Link></>}</span>}
              {p.go && p.next && !ticked.has(p.key) && <NextEpButton it={p} known={p.next} className="ep-log upnext-next" onDone={() => setTicked((t) => new Set(t).add(p.key))} onFail={() => setTicked((t) => { const n = new Set(t); n.delete(p.key); return n; })}>{`S${p.next.s} E${p.next.e}`}</NextEpButton>}
              {p.go && p.length && <span className="mono upnext-len">{p.length}</span>}
              {/* A film resume card: "52:00 of 1h 48m · Resume"; the button opens the Resume sheet (outside the popup link, like Continue). */}
              {p.resume && <span className="upnext-w">{p.why} · <ResumeButton it={p} stopped={p.resume.min} runtime={p.resume.of} className="rs-go">Resume</ResumeButton></span>}
              {p.kind === "still" && (
                <span className="upnext-ask">
                  <button type="button" title="Keep watching: ask again in a month" onClick={() => snooze(p.key)}>Keep</button>
                  <button type="button" aria-label="Move to Partly watched" title="Move to Partly watched" onClick={() => toPartly(p)}>Move to Partly</button>
                </span>
              )}
              <button type="button" className="upnext-x" aria-label={`Not now: ${p.title}`} title="Not now (hide for a month)" onClick={() => snooze(p.key)}>×</button>
            </li>
          ))}
        </ul>
      )}
      </Collapse>
    </section>
  );
}
