"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { logUse, sendUse, setUsage } from "@/lib/usage-client";
import { requestEvent } from "@/lib/usage";

const MAX_REQUESTS = 40; // slow or failed requests kept per visit: a bad connection must not push everything else out
let opened = false;

/** Usage log (docs/features/usage-log.md): how the app opened, pages, slow or failed requests, errors. Renders nothing; `on` is false for accounts that are not logged. */
export default function UsageLog({ on }: { on: boolean }) {
  const path = usePathname();
  useEffect(() => { setUsage(on); return () => { sendUse(); setUsage(null); }; }, [on]);
  useEffect(() => { if (on) logUse("page", { p: path }); }, [on, path]);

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
