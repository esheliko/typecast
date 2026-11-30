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
 * One tap: "I watched the next episode" (docs/features/place-card.md). ONE `setProgress` write, no revalidation; `LibProvider` shows it at once.
 * `known` is the next episode when the caller already has it (a Watch next card); otherwise it is looked up on tap, so a list of rows costs nothing until used.
 * The button says what it is doing the moment it is tapped, and the toast has an Undo that restores the place.
 */
export function NextEpButton({ it, known, className = "ep-next", onDone, children = "Next ✓" }: { it: Item & { progress?: Ep | null }; known?: Ep | null; className?: string; onDone?: (ep: Ep) => void; children?: React.ReactNode }) {
  const lib = useLib();
  const [busy, setBusy] = useState(false);
  const live = useRef(false);
  const run = async () => {
    if (live.current) return;
    live.current = true; setBusy(true);
    const m = lib.get(it.key);
    const before: Ep | null = (m?.progress === undefined ? it.progress : m.progress) ?? null;
    try {
      let ep: Ep | null = known ?? null;
      if (!ep) {
        const r = await nextAfter(it.id, before ?? { s: 1, e: 0 });
        if ("why" in r) { lib.notify(r.why === "unaired" ? "The next episode hasn’t aired yet." : "That was the last episode."); return; }
        ep = r.ep;
      }
      if (before && !isAhead(ep, before)) return;
      await setProgress("tv", it.id, ep.s, ep.e);
      lib.touch(); lib.setPlace(it.key, ep);
      const to = ep;
      lib.notify(`S${to.s} E${to.e} marked watched`, () => {
        (before ? setProgress("tv", it.id, before.s, before.e) : clearProgress("tv", it.id)).then(() => { lib.touch(); lib.setPlace(it.key, before); }).catch(() => {});
      });
      onDone?.(to);
    } catch { lib.notify("Couldn’t save that. Try again."); }
    finally { live.current = false; setBusy(false); }
  };
  return <button type="button" className={className} disabled={busy} aria-busy={busy} onClick={run} aria-label={`Mark the next episode of ${it.title} watched`}>{busy ? "…" : children}</button>;
}
