"use client";
import { useEffect, useRef, useState } from "react";
import { atLeast, levelFromCookie } from "@/lib/cpu-level";
import { localGet, localSet } from "@/lib/local-cache";

// One shared cache and a tiny batcher: every rating on screen asks in the same tick, the server answers once.
// Scores are also kept in the browser (a score for 5 days, "no score" for 1), so reopening the app asks the server again only for new titles:
// these badges were the second-biggest server CPU cost (2026-11-29). Past the "ok" budget level no new scores are asked for at all.
const known = new Map<string, number | null>();
const NS = "imdb", KEEP = 5 * 86_400_000, KEEP_NONE = 86_400_000;
function remembered(k: string): number | null | undefined {
  if (known.has(k)) return known.get(k);
  const v = localGet<number | null>(NS, k, KEEP);
  if (v === undefined || (v === null && localGet<null>(NS, k, KEEP_NONE) === undefined)) return undefined;
  known.set(k, v);
  return v;
}
const waiting = new Map<string, ((n: number | null) => void)[]>();
let timer: ReturnType<typeof setTimeout> | null = null;

function flush() {
  timer = null;
  const batch = [...waiting.entries()];
  waiting.clear();
  for (let i = 0; i < batch.length; i += 40) {
    const part = batch.slice(i, i + 40);
    fetch(`/api/imdb?k=${part.map(([k]) => k).join(",")}`)
      .then((r) => (r.ok ? r.json() : null), () => null)
      .then((d: Record<string, number> | null) => { const ok = !!d && typeof d === "object"; /* a failed call is not kept: try again next open */ for (const [k, cbs] of part) { const v = d?.[k] ?? null; known.set(k, v); if (ok) localSet(NS, k, v); cbs.forEach((cb) => cb(v)); } });
  }
}

function ask(k: string, cb: (n: number | null) => void) {
  if (atLeast(levelFromCookie(document.cookie), "lean")) return; // resting: no badge
  const list = waiting.get(k) ?? [];
  list.push(cb);
  waiting.set(k, list);
  if (!timer) timer = setTimeout(flush, 30);
}

/**
 * "IMDb 7.8" for a film or series key like "movie:603", with `lead` before it (e.g. " · "). Renders nothing until IMDb answers, and nothing when it has no score.
 * A score not already known is asked for only once the badge is near the screen: a 700-title Library used to ask for every row at once
 * (about 20 server calls, up to 8 s), which held up the page and every tap after it.
 */
export function ImdbRate({ k, lead = "" }: { k: string; lead?: string }) {
  const [v, setV] = useState<number | null>(known.get(k) ?? null);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const r = remembered(k);
    if (r !== undefined) { setV(r); return; }
    let live = true;
    const el = box.current;
    const go = () => ask(k, (n) => { if (live) setV(n); });
    if (!el || typeof IntersectionObserver === "undefined") { go(); return () => { live = false; }; }
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: "400px" });
    io.observe(el);
    return () => { live = false; io.disconnect(); };
  }, [k]);
  return v ? <>{lead}IMDb {v.toFixed(1)}</> : <span ref={box} />;
}
