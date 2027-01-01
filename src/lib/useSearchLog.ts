"use client";
import { useEffect, useRef, type RefObject } from "react";
import { beforeSend, pushUse } from "./usage-client";
import { LOOK_MS, linkId, searchTrack, type Shown } from "./usage";

/** The results in screen order, read from the page itself, so the log says what was really shown. A poster's hidden twin link is skipped. */
function readShown(box: HTMLElement | null): Shown[] {
  const out: Shown[] = [], seen = new Set<string>();
  let section = "";
  box?.querySelectorAll<HTMLElement>('h2, a[href^="/title/"]:not([tabindex="-1"]), a[href^="/person/"]').forEach((el) => {
    if (el.tagName === "H2") { section = (el.textContent ?? "").slice(0, 40); return; }
    const to = linkId(el.getAttribute("href") ?? "");
    if (seen.has(section + to)) return;
    seen.add(section + to);
    out.push([section, to, (el.querySelector(".nm, .pc-t, .weak-t")?.textContent ?? el.textContent ?? "").trim().slice(0, 60)]);
  });
  return out;
}

/**
 * Usage log for one search box (docs/features/usage-log.md): one line in the component that owns the box. `ready`: the results for `term`
 * are on screen (false while they load). Renders nothing, changes nothing and sends nothing by itself.
 */
export function useSearchLog(where: string, { term, ready, box, fix, within, error }: { term: string; ready: boolean; box: RefObject<HTMLElement | null>; fix?: string | null; within?: string; error?: string }) {
  const track = useRef<ReturnType<typeof searchTrack> | null>(null);
  track.current ??= searchTrack(where, pushUse);
  const t0 = useRef(0);
  const now = useRef({ term, fix, within, error });
  now.current = { term, fix, within, error };
  const put = (ms: number) => {
    const n = now.current;
    track.current!.shown({ q: n.term.slice(0, 100), ms, list: readShown(box.current), fix: n.fix || undefined, in: n.within, err: n.error || undefined }, Date.now());
  };

  useEffect(() => { t0.current = Date.now(); track.current!.typed(term.slice(0, 100), Date.now()); }, [term]);
  useEffect(() => {
    if (!ready || term.length < 2) return;
    const ms = Date.now() - t0.current;
    // A moment later, not now: right after a keystroke the old results are still up until the box turns to "loading". Again once slower sections are in.
    const a = setTimeout(() => put(ms), 50), b = setTimeout(() => put(ms), LOOK_MS);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [term, ready, error, within]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const el = e.target as HTMLElement;
      if (now.current.term.length < 2 || !box.current?.contains(el)) return;
      const a = el.closest("a[href]"), b = a ? null : el.closest("button");
      if (!a && !b) return;
      put(Date.now() - t0.current); // the list as it is at this tap
      track.current!.tap(a ? linkId(a.getAttribute("href")!) : (b!.getAttribute("aria-label") ?? b!.textContent ?? "").trim().slice(0, 60), !a, Date.now());
    };
    document.addEventListener("click", click, true);
    const off = beforeSend(() => track.current!.away(Date.now()));
    return () => { document.removeEventListener("click", click, true); off(); track.current!.close(Date.now()); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
