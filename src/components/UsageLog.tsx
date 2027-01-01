"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { beforeSend, logUse, pushUse, sendUse, setUsage } from "@/lib/usage-client";
import { requestEvent, scrollTrack, type UsageEvent } from "@/lib/usage";
import { screenState } from "@/lib/screen-state";

const MAX_REQUESTS = 40; // slow or failed requests kept per visit: a bad connection must not push everything else out
const WAIT_MAX = 30_000, CHECK_MS = 100;
let opened = false;
let asked: number | null = null; // when the tap (or Back) that leads to the next page happened

/**
 * Times the page just opened, onto its `page` event: `ms` from the tap until nothing on the screen is still a grey placeholder, `pics` until the pictures
 * on it are in, or `gave` when the person went elsewhere (or 30 s passed) before `ms`. Only looks; stops as soon as both are known.
 */
function timePage(ev: UsageEvent, start: number): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined, clear = 0, over = false;
  const stop = () => {
    if (over) return;
    over = true; clearTimeout(timer); off();
    if (ev.ms === undefined) ev.gave = Date.now() - start;
  };
  const off = beforeSend(stop);
  const look = () => {
    const now = Date.now(), { loading, pictures } = screenState();
    // Two looks in a row: between a placeholder and the real thing there can be an empty moment.
    if (ev.ms === undefined) { if (loading) clear = 0; else if (clear) ev.ms = clear - start; else clear = now; }
    if (ev.ms !== undefined && !pictures) { ev.pics = now - start; stop(); return; }
    if (now - start > WAIT_MAX) stop(); else timer = setTimeout(look, CHECK_MS);
  };
  look();
  return stop;
}

/** Usage log (docs/features/usage-log.md): how the app opened, pages and how long they took, long scrolling, slow or failed requests, errors. Renders nothing; `on` is false when the log is switched off. */
export default function UsageLog({ on }: { on: boolean }) {
  const path = usePathname();
  useEffect(() => { setUsage(on); return () => { sendUse(); setUsage(null); }; }, [on]);
  // Before the effect that reads `asked`: effects run in order, and the first page has no tap.
  useEffect(() => {
    if (!on) return;
    const track = scrollTrack(pushUse);
    let user = false; // the person is scrolling: a finger, wheel or key moved the page since the last tap (momentum included)
    const moved = () => { user = true; };
    const key = (e: KeyboardEvent) => { if (/^(Arrow(Up|Down)|Page(Up|Down)|Home|End| )$/.test(e.key)) user = true; };
    const scroll = (e: Event) => {
      const el = e.target === document ? document.scrollingElement : (e.target as Element);
      if (el) track.move(el, el.scrollTop, innerHeight, user, Date.now());
    };
    const tap = (e: Event) => {
      asked = Date.now();
      const el = (e.target as Element | null)?.closest?.("a[href],button,input,select,summary,label");
      if (!el) return;
      user = false;
      track.stop(location.pathname, el.matches("a") ? "link" : el.matches("input,select,label") ? "field" : "button");
    };
    const back = () => { asked = Date.now(); user = false; track.stop(location.pathname, "back"); };
    const off = beforeSend(() => track.stop(location.pathname, "left"));
    const quiet = { capture: true, passive: true };
    document.addEventListener("scroll", scroll, quiet); document.addEventListener("touchmove", moved, quiet); document.addEventListener("wheel", moved, quiet);
    document.addEventListener("keydown", key, true); document.addEventListener("click", tap, true); window.addEventListener("popstate", back);
    return () => {
      off();
      document.removeEventListener("scroll", scroll, quiet); document.removeEventListener("touchmove", moved, quiet); document.removeEventListener("wheel", moved, quiet);
      document.removeEventListener("keydown", key, true); document.removeEventListener("click", tap, true); window.removeEventListener("popstate", back);
    };
  }, [on]);
  useEffect(() => {
    if (!on) return;
    const now = Date.now(), first = !opened && asked === null;
    const start = first ? Math.round(performance.timeOrigin) : asked && now - asked < WAIT_MAX ? asked : now;
    asked = null;
    const ev: UsageEvent = { t: now, e: "page", p: path };
    pushUse(ev);
    return timePage(ev, start);
  }, [on, path]);

  useEffect(() => {
    if (!on) return;
    const origin = location.origin;
    let left = MAX_REQUESTS;
    const open = () => setTimeout(() => {
      if (opened) return;
      opened = true;
      const n = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      const paint = performance.getEntriesByName("first-contentful-paint")[0]?.startTime;
      logUse("open", {
        how: n?.type, first: Math.round(n?.responseStart ?? 0), paint: paint ? Math.round(paint) : null, load: Math.round(n?.loadEventEnd ?? 0),
        app: matchMedia("(display-mode: standalone)").matches, w: innerWidth, h: innerHeight,
      }, Math.round(performance.timeOrigin));
    }, 0);
    if (document.readyState === "complete") open(); else window.addEventListener("load", open, { once: true });

    let po: PerformanceObserver | undefined;
    try {
      po = new PerformanceObserver((l) => l.getEntries().forEach((r) => {
        const ev = left > 0 ? requestEvent(r as PerformanceResourceTiming, origin) : null;
        if (ev) { left--; const { e, ...d } = ev; logUse(e, d, Math.round(performance.timeOrigin + r.startTime)); }
      }));
      po.observe({ type: "resource" });
    } catch { /* an old browser: no request timings */ }

    const err = (e: ErrorEvent) => logUse("error", { msg: e.message, at: e.filename ? `${e.filename.replace(origin, "")}:${e.lineno}` : undefined, p: location.pathname });
    const rej = (e: PromiseRejectionEvent) => { if (e.reason?.name !== "AbortError") logUse("error", { msg: String(e.reason?.message ?? e.reason), digest: e.reason?.digest, p: location.pathname }); };
    const hide = () => { if (document.visibilityState === "hidden") sendUse(); };
    window.addEventListener("error", err); window.addEventListener("unhandledrejection", rej);
    document.addEventListener("visibilitychange", hide); window.addEventListener("pagehide", sendUse);
    return () => {
      po?.disconnect(); window.removeEventListener("load", open);
      window.removeEventListener("error", err); window.removeEventListener("unhandledrejection", rej);
      document.removeEventListener("visibilitychange", hide); window.removeEventListener("pagehide", sendUse);
    };
  }, [on]);
  return null;
}
