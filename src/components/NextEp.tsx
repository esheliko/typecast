"use client";
import { useRef, useState } from "react";
import { clearProgress, setProgress } from "@/app/actions";
import { useLib } from "./cast/LibState";
import { getJson } from "@/lib/who-client";
import { isAhead } from "@/lib/watch-library";
import type { Item } from "@/lib/types";
import type { WhoEp } from "@/lib/who-data";

type Ep = { s: number; e: number };
type Res = { episodes: WhoEp[] };

/** The episode after `from` that exists, or the reason there is none. Asks for one season at most twice, cut at that episode (nothing later reaches the browser). */
async function nextAfter(id: number, from: Ep): Promise<{ ep: Ep } | { why: "unaired" | "none" }> {
  const find = async (s: number, e: number) => (await getJson<Res>(`/api/who/season?tv=${id}&s=${s}&upto=${e}`)).episodes.find((x) => x.e === e);
  const same = await find(from.s, from.e + 1);
  if (same) return same.aired ? { ep: { s: from.s, e: from.e + 1 } } : { why: "unaired" };
  const roll = await find(from.s + 1, 1);
  if (roll) return roll.aired ? { ep: { s: from.s + 1, e: 1 } } : { why: "unaired" };
  return { why: "none" };
}

/**
 * One tap: "I watched the next episode" (docs/features/place-card.md). ONE `setProgress` write, no revalidation.
 * Optimistic: the place and the toast (with Undo) change the moment the episode is known, then the write runs; a failed write puts the old place back with an error toast.
 * `known` is the next episode when the caller already has it (a Watch next card); otherwise it is looked up (a read, started on touch/hover/focus so it is usually
 * done by the time of the tap), so a list of rows costs nothing until used. The label says which episode it logs when children are not given.
 */
export function NextEpButton({ it, known, className = "ep-log", onDone, onFail, children }: { it: Item & { progress?: Ep | null }; known?: Ep | null; className?: string; onDone?: (ep: Ep) => void; onFail?: () => void; children?: React.ReactNode }) {
  const lib = useLib();
  const [busy, setBusy] = useState(false);
  const live = useRef(false);
  const look = useRef<{ from: string; p: Promise<Awaited<ReturnType<typeof nextAfter>>> } | null>(null);
  const placeOf = (): Ep | null => { const m = lib.get(it.key); return (m?.progress === undefined ? it.progress : m.progress) ?? null; };
  const lookup = () => {
    const before = placeOf();
    const from = before ? `${before.s}-${before.e}` : "0";
    if (look.current?.from !== from) look.current = { from, p: nextAfter(it.id, before ?? { s: 1, e: 0 }) };
    return look.current.p;
  };
  const warm = () => { if (!known && !busy) lookup().catch(() => { look.current = null; }); };
  const run = async () => {
    if (live.current) return;
    live.current = true; setBusy(true);
    const before = placeOf();
    let placed = false;
    try {
      let ep: Ep | null = known ?? null;
      if (!ep) {
        const r = await lookup();
        if ("why" in r) { lib.notify(r.why === "unaired" ? "The next episode hasn’t aired yet." : "That was the last episode."); return; }
        ep = r.ep;
      }
      if (before && !isAhead(ep, before)) return;
      const to = ep;
      // Show it at once: the place, the toast and its Undo. The write follows.
      lib.setPlace(it.key, to); placed = true;
      lib.notify(`S${to.s} E${to.e} marked watched`, () => {
        lib.setPlace(it.key, before);
        (before ? setProgress("tv", it.id, before.s, before.e) : clearProgress("tv", it.id)).then(() => lib.touch()).catch(() => { lib.setPlace(it.key, to); lib.notify("Couldn’t undo that. Try again."); });
      });
      onDone?.(to);
      await setProgress("tv", it.id, to.s, to.e);
      lib.touch();
    } catch {
      look.current = null;
      if (placed) { lib.setPlace(it.key, before); onFail?.(); }
      lib.notify("Couldn’t save that. Try again.");
    }
    finally { live.current = false; setBusy(false); }
  };
  return <button type="button" className={className} disabled={busy} aria-busy={busy} onClick={run} onPointerDown={warm} onFocus={warm} onMouseEnter={warm} aria-label={`Mark the next episode of ${it.title} watched`}><span>{children ?? "Next"}</span><svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></button>;
}
