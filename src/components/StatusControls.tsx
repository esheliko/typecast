"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useLib } from "@/components/cast/LibState";
import StarRating from "@/components/StarRating";
import StatusIcon from "@/components/cast/StatusIcon";
import { setRating } from "@/app/actions";
import { PRIORITY_LABEL, STATUS_LABEL, type Item, type LibItem, type Priority, type Status } from "@/lib/types";

/**
 * The title popup's status controls: the same marks as the quick marks (same names, icons, colours, toast with Undo,
 * confirm before losing a rating or note, "Mark related" after Watched), only bigger and labelled. Tapping the lit one removes the mark.
 * Status and priority live in LibProvider, so the poster underneath changes at once; only the rating is saved from here.
 */
export default function StatusControls({ item, lib }: { item: Item; lib: LibItem | null }) {
  const { get, mark, markRich, touch, defaultPriority, notify } = useLib();
  const m = get(item.key);
  const status = m?.status ?? null;
  const priority: Priority = m?.priority ?? lib?.priority ?? defaultPriority;
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  // The tap shows at once (`over`); the server value is only the starting point. A failed save puts the old rating back.
  const [over, setOver] = useState<number | null>(null);
  // A removed title loses its rating on the server; start from zero if it is added again before the page refreshes.
  useEffect(() => { if (!m) setOver(0); }, [m]);
  const stars = !m ? 0 : over ?? lib?.rating ?? 0;
  const toggle = (s: Status) => mark(item, status === s ? null : s, s === "watchlist" ? priority : undefined);
  const save = (next: number, before: number) => {
    setErr(""); setOver(next);
    start(async () => {
      try { await setRating(item.type, item.id, next); touch(); if (next > 0) markRich(item.key); }
      catch { setOver(before); setErr("Could not save that. Check your connection and try again."); }
    });
  };
  const rate = (n: number) => {
    const next = stars === n ? 0 : n;
    const before = stars;
    save(next, before);
    // Tapping the lit star clears the rating: say so, and offer the way back (a slip of the thumb must not lose a rating).
    if (next === 0 && before > 0) notify(`Rating cleared (was ${before} ${before === 1 ? "star" : "stars"})`, () => save(before, 0));
  };
  const [open, setOpen] = useState(false);
  // A pick swaps the focused button for another one (the quick buttons give way to the status button, the menu closes). Keyboard and
  // screen-reader users would land on the page behind the popup, so focus moves to the button that replaced it.
  const root = useRef<HTMLDivElement>(null), curBtn = useRef<HTMLButtonElement>(null), firstQ = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  const keepFocus = () => { refocus.current = !!root.current?.contains(document.activeElement); };
  const pick = (s: Status) => { keepFocus(); toggle(s); setOpen(false); };
  useEffect(() => {
    if (!refocus.current) return;
    const el = (status ? curBtn : firstQ).current;
    if (el) { refocus.current = false; el.focus(); }
  }, [status, open]);
  const cur: Status | null = status;
  const curKind = cur === "watchlist" && priority === "must" ? "must" : cur;
  const opt = (s: Status, cls: string) => (
    <button key={s} type="button" className={`chip sc mc-opt ${cls}`} aria-pressed={status === s} onClick={() => pick(s)}>
      <StatusIcon kind={s === "watchlist" && priority === "must" && status === s ? "must" : s} size={16} />{STATUS_LABEL[s]}
    </button>
  );
  return (
    <div aria-busy={pending} ref={root}>
      <div className="mc-line">
        {!cur ? (
          // Not in the library yet: say what you can do, one tap, on the same line (the menu keeps Watching / Partial).
          <div className="mc-quick" role="group" aria-label="Add to my library">
            <button type="button" ref={firstQ} className="chip sc mc-q" onClick={() => pick("watchlist")}>
              <StatusIcon kind="watchlist" size={16} /><span className="mc-cur-t">To watch</span>
            </button>
            <button type="button" className="chip sc mc-q" onClick={() => pick("watching")}>
              <StatusIcon kind="watching" size={16} /><span className="mc-cur-t">Watching</span>
            </button>
            <button type="button" className="chip sc mc-q watchedq" onClick={() => pick("watched")}>
              <StatusIcon kind="watched" size={16} /><span className="mc-cur-t">Watched</span>
            </button>
            <button type="button" className="mc-partly" onClick={() => pick("partial")}>Partly watched</button>
          </div>
        ) : (
        <button type="button" className={`chip sc mc-cur ${cur === "watched" ? cur : "none"}${cur === "watchlist" && priority === "must" ? " must" : ""}`} aria-expanded={open} ref={curBtn}
          aria-label={cur ? `${STATUS_LABEL[cur]}. Change` : "Add to my library"} onClick={() => setOpen((o) => !o)}>
          {curKind ? <StatusIcon kind={curKind} size={16} /> : <span aria-hidden="true">+</span>}
          <span className="mc-cur-t">{cur ? STATUS_LABEL[cur] : "Add to my library"}</span>
          <svg className="mc-chev" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : undefined }}><path d="M6 9l6 6 6-6" /></svg>
        </button>
        )}
        {status && (
          <StarRating value={stars} onRate={rate} label="Your rating" style={{ fontSize: 20 }} />
        )}
      </div>
      {open && (
        <div className="mc-menu">
          <div className="mc-grid" role="group" aria-label="Status">
            {opt("watchlist", priority === "must" ? "must" : "watchlist")}
            {opt("watching", "watching mc-now")}
            <div className="mc-pair" role="group" aria-label="Past">
              {opt("watched", "watched")}
              {opt("partial", "partial")}
            </div>
          </div>
          {status === "watchlist" && (
            <div className="mc-row" role="group" aria-label="How much you want to watch it">
              <span className="mc-label">How much do you want it?</span>
              <div className="seg">
                {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => (
                  <button key={p} type="button" aria-pressed={priority === p} onClick={() => mark(item, "watchlist", p)}>{PRIORITY_LABEL[p]}</button>
                ))}
              </div>
            </div>
          )}
          {status && (
            <button type="button" className="mc-remove" onClick={() => { keepFocus(); mark(item, null); setOpen(false); }}>Remove from my library</button>
          )}
        </div>
      )}
      {err && <p className="small err" role="alert" style={{ margin: "6px 0 0" }}>{err}</p>}
    </div>
  );
}
