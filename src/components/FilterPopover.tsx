"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const NARROW = "(max-width: 639px)";
const subscribe = (cb: () => void) => { const m = window.matchMedia(NARROW); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
const useNarrow = () => useSyncExternalStore(subscribe, () => window.matchMedia(NARROW).matches, () => false);

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * The one filter popover (Library and Browse). A button with an optional count badge opens a panel that floats OVER the page, so nothing
 * below it moves: a bottom sheet on a phone, a dropdown anchored under the button on a wide screen. It closes on Escape, on a tap outside
 * and on "Done"; focus moves into it on open and back to the button on close. The panel is rendered in <body> (a sticky bar would trap its stacking).
 */
export default function FilterPopover({ label = "Filter", title, count = 0, align = "right", width = 380, onClear, children, buttonClassName = "" }: {
  label?: string; title?: string; count?: number; align?: "left" | "right"; width?: number; onClear?: () => void; children: React.ReactNode; buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const narrow = useNarrow();
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; maxH: number } | null>(null);
  useEffect(() => setMounted(true), []);

  const close = useCallback((refocus = true) => { setOpen(false); if (refocus) btn.current?.focus(); }, []);

  // Desktop: sit under the button, kept in step with the page while open (the pinned bar can move as you scroll).
  const place = useCallback(() => {
    const b = btn.current; if (!b) return;
    const r = b.getBoundingClientRect();
    const w = Math.min(width, window.innerWidth - 24);
    const left = align === "right" ? r.right - w : r.left;
    const below = window.innerHeight - r.bottom - 12, above = r.top - 12;
    const up = below < 320 && above > below; // no room underneath: open upward
    setPos({ ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }), maxH: Math.max(200, up ? above : below), left: Math.max(12, Math.min(left, window.innerWidth - w - 12)) });
  }, [align, width]);
  useLayoutEffect(() => {
    if (!open || narrow) return;
    place();
    window.addEventListener("scroll", place, { passive: true }); window.addEventListener("resize", place);
    return () => { window.removeEventListener("scroll", place); window.removeEventListener("resize", place); };
  }, [open, narrow, place]);

  useEffect(() => {
    if (!open) return;
    // (focus moves into the panel in the effect below, once it is visible)
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); close(); return; }
      if (e.key !== "Tab" || !panel.current) return;
      const f = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1], at = document.activeElement;
      if (e.shiftKey && (at === first || at === panel.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panel.current?.contains(t) || btn.current?.contains(t)) return;
      close(false);
    };
    document.addEventListener("keydown", key, true);
    document.addEventListener("pointerdown", down, true);
    return () => { document.removeEventListener("keydown", key, true); document.removeEventListener("pointerdown", down, true); };
  }, [open, close]);

  useEffect(() => { if (open && (narrow || pos) && panel.current && !panel.current.contains(document.activeElement)) panel.current.focus({ preventScroll: true }); }, [open, narrow, pos]);

  const sheet = open && mounted && createPortal(
    <>
      {narrow && <div className="fpop-back" aria-hidden="true" />}
      <div ref={panel} id={id} role="dialog" aria-label={title ?? label} tabIndex={-1} className={`fpop-panel${narrow ? " fp-sheet" : ""}`}
        style={narrow ? undefined : { top: pos?.top, bottom: pos?.bottom, maxHeight: pos?.maxH, left: pos?.left ?? 0, width: Math.min(width, typeof window === "undefined" ? width : window.innerWidth - 24), visibility: pos ? "visible" : "hidden" }}>
        <div className="fpop-head">
          <strong>{title ?? label}</strong>
          <span className="fpop-acts">
            {onClear && count > 0 && <button type="button" className="linkish" onClick={onClear}>Clear all</button>}
            <button type="button" className="btn sm gold" onClick={() => close()}>Done</button>
          </span>
        </div>
        <div className="fpop-body">{children}</div>
      </div>
    </>,
    document.body,
  );

  return (
    <>
      <button ref={btn} type="button" className={`fpop-btn${buttonClassName ? ` ${buttonClassName}` : ""}`} aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined} data-on={count > 0 || undefined} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M4 5h16l-6 8v6l-4-2v-4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
        <span>{label}</span>
        {count > 0 && <span className="fpop-n mono" aria-label={`${count} active`}>{count}</span>}
      </button>
      {sheet}
    </>
  );
}
