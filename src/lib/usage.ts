/**
 * Usage log, pure part (unit tested in tests/unit/usage.test.ts): what is worth keeping, and the life of one search.
 * Read docs/features/usage-log.md before changing. The browser side is usage-client.ts, the server side api/usage.
 */

/** One result as it was on screen: [section heading, link ("person/3051"), name]. */
export type Shown = [section: string, to: string, name: string];
/** One tap in the results: `i` is the place in the whole list (0 = first) or -1 for a button ("Mark Watched"). `ms` since the results came. */
export type Tap = { to: string; i: number; ms: number };

export type UsageEvent = { t: number; e: string } & Record<string, unknown>;

export const MAX_EVENTS = 200;      // per send
export const MAX_BYTES = 48_000;    // per send (browsers refuse a beacon over 64 KB)
export const SLOW_MS = 2500;        // a request slower than this is logged
export const LOOK_MS = 1500;        // results on screen for less than this, untapped, were just typing on
const MAX_SHOWN = 12;

/** "/title/movie/603?x=1" -> "title/movie/603". */
export const linkId = (href: string) => href.replace(/[?#].*$/, "").replace(/^\//, "");

/** A finished same-origin request worth logging, or null. Only the path is kept: a query can hold typed text, and searches are logged on their own. */
export function requestEvent(r: { name: string; initiatorType: string; duration: number; responseStatus?: number }, origin: string): { e: "slow" | "fail"; p: string; ms: number; s?: number } | null {
  if (r.initiatorType !== "fetch" && r.initiatorType !== "xmlhttprequest") return null;
  if (!r.name.startsWith(origin + "/")) return null;
  const u = new URL(r.name);
  const ms = Math.round(r.duration), s = r.responseStatus || undefined;
  const p = u.pathname + (u.searchParams.has("_rsc") ? " (page)" : "");
  if (s && s >= 400) return { e: "fail", p, ms, s };
  return ms >= SLOW_MS ? { e: "slow", p, ms, ...(s ? { s } : {}) } : null;
}

export type Results = { q: string; ms: number; list: Shown[]; fix?: string; in?: string; err?: string };
type Open = Results & { at: number; taps: Tap[]; sent: boolean };

/**
 * Follows one search box. A search starts when its results show, collects every tap, and is written once, when it is over: the text
 * changed, was cleared, or the app was left. Results that were only passed while typing ("ton", "toni") are not written.
 * Coming back to a search that was already written and tapping a result then writes the new taps as a second event (`again`).
 */
export function searchTrack(where: string, emit: (ev: UsageEvent) => void) {
  let cur: Open | null = null;
  const write = (end: string, now: number) => {
    if (!cur) return;
    const c = cur, stay = now - c.at;
    if (!c.taps.length && (c.sent || stay < LOOK_MS)) return;
    emit({
      t: c.at, e: "search", where, q: c.q, ms: c.ms, n: c.list.length, shown: c.list.slice(0, MAX_SHOWN), taps: c.taps, stay, end,
      ...(c.fix ? { fix: c.fix } : {}), ...(c.in ? { in: c.in } : {}), ...(c.err ? { err: c.err } : {}), ...(c.sent ? { again: 1 } : {}),
    });
    c.sent = true; c.taps = [];
  };
  const same = (q: string, ctx?: string) => !!cur && cur.q === q && cur.in === ctx;
  return {
    /** The results for a text are on screen, or changed (a slower section arrived). */
    shown(r: Results, now: number) {
      if (same(r.q, r.in)) { cur = { ...cur!, ...r, ms: cur!.ms }; return; }
      write("changed", now); cur = { ...r, at: now, taps: [], sent: false };
    },
    /** The text in the box changed. */
    typed(q: string, now: number) { if (cur && cur.q !== q) { write(q ? "changed" : "cleared", now); cur = null; } },
    tap(to: string, button: boolean, now: number) {
      if (!cur) return;
      cur.taps.push({ to, i: button ? -1 : cur.list.findIndex((s) => s[1] === to), ms: now - cur.at });
    },
    /** The app went to the background: write what there is, keep following. */
    away(now: number) { write("left", now); },
    /** The box itself went away (another tab of the app). */
    close(now: number) { write("closed", now); cur = null; },
  };
}
export type SearchTrack = ReturnType<typeof searchTrack>;

/** Newest events that fit one send. */
export function fit(events: UsageEvent[]): UsageEvent[] {
  let out = events.slice(-MAX_EVENTS);
  while (out.length > 1 && new TextEncoder().encode(JSON.stringify(out)).length > MAX_BYTES) out = out.slice(Math.ceil(out.length / 4));
  return out;
}

const trim = (v: unknown, depth = 0): unknown => {
  if (typeof v === "string") return v.slice(0, 300).replace(/\u0000/g, "");
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "boolean" || v === null) return v;
  if (depth > 3) return null;
  if (Array.isArray(v)) return v.slice(0, 40).map((x) => trim(x, depth + 1));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).slice(0, 20).map(([k, x]) => [k.slice(0, 20), trim(x, depth + 1)]));
  return null;
};

/** Server side: the body of a send, checked and cut to size, or null when it is not one. */
export function parseSend(text: string): { visit: string; events: UsageEvent[] } | null {
  if (text.length > MAX_BYTES * 1.25) return null;
  let b: unknown;
  try { b = JSON.parse(text); } catch { return null; }
  const { visit, events } = (b ?? {}) as { visit?: unknown; events?: unknown };
  if (typeof visit !== "string" || !/^[a-z0-9]{4,20}$/.test(visit) || !Array.isArray(events)) return null;
  const ok = events.filter((x) => x && typeof x === "object" && typeof x.e === "string" && typeof x.t === "number").slice(0, MAX_EVENTS).map((x) => trim(x) as UsageEvent);
  return ok.length ? { visit, events: ok } : null;
}

/** Whose use is logged. `USAGE_LOG`: unset = the owner only; "off" = nobody; "test" = everyone's browser collects, nothing is stored (smoke runs). */
export function usageMode(env: string | undefined, isOwner: boolean): "off" | "test" | "on" {
  if (env === "off") return "off";
  if (env === "test") return "test";
  return isOwner ? "on" : "off";
}
