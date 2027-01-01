import { atLeast, levelFromCookie } from "./cpu-level";
import { fit, MAX_EVENTS, type UsageEvent } from "./usage";

/**
 * Usage log, browser side: events wait in memory and go out in one beacon when the app is left. Nothing is sent while the app is in use.
 * Until `setUsage` says whether this account is logged, events are only held; when it is not, they are dropped and nothing is kept.
 */
let on: boolean | null = null;
let events: UsageEvent[] = [];
const closers = new Set<() => void>(); // open searches write themselves just before a send
const visit = Math.random().toString(36).slice(2, 10).padEnd(8, "0");

export function setUsage(v: boolean | null) { on = v; if (v === false) events = []; }
export function logUse(e: string, data: Record<string, unknown> = {}, t = Date.now()) { pushUse({ t, e, ...data }); }
export function pushUse(ev: UsageEvent) {
  if (on === false) return;
  events.push(ev);
  if (events.length > MAX_EVENTS) events = events.slice(-MAX_EVENTS);
}
export function beforeSend(f: () => void) { closers.add(f); return () => { closers.delete(f); }; }

export function sendUse() {
  if (!on) return;
  closers.forEach((f) => f());
  // Offline: keep them for the next time the app is left. Saving server CPU ("low"): the server would turn them away.
  if (!events.length || !navigator.onLine || atLeast(levelFromCookie(document.cookie), "low")) return;
  const body = JSON.stringify({ visit, events: fit(events) });
  if (navigator.sendBeacon("/api/usage", new Blob([body], { type: "application/json" }))) events = [];
}
