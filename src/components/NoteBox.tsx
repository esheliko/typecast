"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { setNote } from "@/app/actions";
import { useLib } from "@/components/cast/LibState";
import type { MediaType } from "@/lib/types";

/** The latest text of each title's note in this tab, so the note keeps its words when it moves between its two places (see `NoteSlot`) before the page refreshes. */
const memo = new Map<string, string>();

export default function NoteBox({ type, id, initial, enabled, autoFocus }: { type: MediaType; id: number; initial: string; enabled: boolean; autoFocus?: boolean }) {
  const { markRich } = useLib();
  const [text, setText] = useState(() => memo.get(`${type}:${id}`) ?? initial);
  const [saved, setSaved] = useState(true);
  /** Nothing is said until the note is edited: "Saved" under an untouched box is noise. */
  const [touched, setTouched] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(initial);
  const dirty = useRef(false);
  /** Saves run one after another so an older note can never overwrite a newer one. */
  const chain = useRef<Promise<void>>(Promise.resolve());

  /** Send the pending note now (no-op when nothing changed). A failure keeps the text and the dirty flag so it can be retried. */
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    const v = latest.current;
    dirty.current = false;
    chain.current = chain.current.then(async () => {
      try {
        await setNote(type, id, v);
        if (v.trim()) markRich(`${type}:${id}`);
        if (!dirty.current) { setSaved(true); setFailed(false); }
      } catch {
        dirty.current = true;
        setFailed(true);
      }
    });
  }, [type, id, markRich]);

  // Closing the popup or leaving the page must not drop a note still waiting for its debounce.
  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", hide);
      flush();
    };
  }, [flush]);

  function change(v: string) {
    memo.set(`${type}:${id}`, v);
    setText(v); setSaved(false); setFailed(false); setTouched(true);
    latest.current = v; dirty.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  }
  return (
    <div>
      <textarea dir="auto" id="note" aria-label="Notes" autoFocus={autoFocus} disabled={!enabled} value={text} onChange={(e) => change(e.target.value)} placeholder="Your thoughts, who recommended it, where you stopped" />
      <p className="small muted" role="status" style={{ margin: "4px 0 0", minHeight: "1.5em" }}>
        {!enabled ? "Mark this title Watching, Partly watched, To watch or Watched to keep notes."
          : failed ? <span className="err" role="alert">Could not save your note. <button type="button" onClick={flush} style={{ background: "none", border: 0, color: "inherit", textDecoration: "underline", cursor: "pointer", padding: 0 }}>Retry</button></span>
          : !touched ? "" : saved ? "Saved" : "Saving…"}
      </p>
    </div>
  );
}

/**
 * Where the note lives. Watched and Partly watched titles (what you have seen is what you have something to say about) get a quiet "Add a note" entry right
 * under the status and rating card (the box itself when a note exists); every other title keeps the Notes section at the bottom.
 * The status is read live, so marking a title moves it at once.
 */
export function NoteSlot({ type, id, initial, at }: { type: MediaType; id: number; initial: string; at: "top" | "bottom" }) {
  const { get } = useLib();
  const key = `${type}:${id}`;
  const m = get(key);
  const top = m?.status === "watched" || m?.status === "partial";
  const [open, setOpen] = useState(false);
  if (at === "bottom") return top ? null : <><h2>Notes</h2><NoteBox type={type} id={id} initial={initial} enabled={!!m} /></>;
  if (!top) return null;
  const has = (memo.get(key) ?? initial).trim() !== "";
  return open || has
    ? <div className="note-top"><NoteBox type={type} id={id} initial={initial} enabled autoFocus={open && !has} /></div>
    : <button type="button" className="note-add" onClick={() => setOpen(true)}>Add a note</button>;
}
