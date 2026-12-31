import type { BrowseItem } from "./types";

/**
 * "For you" lists held in the browser, so opening the app does not wait for the server to rank one (2-3 s) and then for posters nobody has
 * downloaded yet (3 s more on a slow phone; measured 2026-12-31). `cur` is the list on screen, reused by a reopen within 10 minutes.
 * `next` is the following visit's list, ranked and its first posters fetched once this visit's screen is quiet: the same one ranking per
 * visit as before, only not while you wait. The cookie tells the server which shuffles (salts) the browser holds, so it does not rank them.
 * Read docs/features/for-you.md before changing.
 */
export interface HeldPage { items: BrowseItem[]; page: number; more: boolean; notice?: string }
export interface HeldList { salt: number; t: number; page: HeldPage }
export interface Held { owner: string; cur?: HeldList; next?: HeldList }

export const HELD_KEY = "tc.foryou";
export const HELD_COOKIE = "tc_fyh";
/** A list older than this is ranked again: ratings and what streams where have moved on. */
export const HELD_MS = 7 * 24 * 3600 * 1000;

/** Short tag of the signed-in user, so one person's picks are never shown to the next person on the same browser. */
export const ownerTag = (uid: string | null | undefined) => (uid ?? "").replace(/[^0-9a-z]/gi, "").slice(0, 12);

const fresh = (l: HeldList | undefined, now: number) => (l && l.page?.items?.length && now - l.t < HELD_MS && now >= l.t ? l : undefined);

/** What is stored, minus anything broken, too old or someone else's. */
export function parseHeld(raw: string | null | undefined, owner: string, now = Date.now()): Held {
  try {
    const h = JSON.parse(raw ?? "null") as Held | null;
    if (h && owner && h.owner === owner) return { owner, cur: fresh(h.cur, now), next: fresh(h.next, now) };
  } catch { /* broken entry: start again */ }
  return { owner };
}

/** The held list for this shuffle, if any. */
export const heldFor = (h: Held, salt: number): HeldList | undefined => [h.cur, h.next].find((l) => l?.salt === salt);

/** `list` is on screen now: it becomes `cur`, and leaves `next` if it was waiting there. */
export const showing = (h: Held, list: HeldList): Held => ({ owner: h.owner, cur: list, next: h.next?.salt === list.salt ? undefined : h.next });

/** The cookie value: owner, then the salts held for now and for the next visit (0 = none). */
export const heldValue = (h: Held) => `${h.owner}.${h.cur?.salt ?? 0}.${h.next?.salt ?? 0}`;
/** The cookie lives as long as the older of the two lists may still be used. */
export function heldCookie(h: Held, now = Date.now()): string {
  const ts = [h.cur, h.next].flatMap((l) => (l ? [l.t] : []));
  const left = ts.length ? Math.floor((Math.min(...ts) + HELD_MS - now) / 1000) : 0;
  return `${HELD_COOKIE}=${left > 0 ? heldValue(h) : ""}; path=/; max-age=${Math.max(0, left)}; samesite=lax`;
}

/**
 * Server side: which shuffle this visit shows, and whether the browser already holds it. `kept` is the shuffle of the last 10 minutes
 * (lib/foryou-salt.ts), which always wins; otherwise the prepared one; otherwise a new one (`fresh`).
 */
export function pickSalt(cookie: string | undefined, owner: string, kept: number | null, freshSalt: number): { salt: number; held: boolean } {
  const m = /^([0-9a-z]+)\.(\d{1,10})\.(\d{1,10})$/i.exec(cookie ?? "");
  const mine = m && owner && m[1] === owner ? { cur: Number(m[2]), next: Number(m[3]) } : null;
  if (kept) return { salt: kept, held: !!mine && (mine.cur === kept || mine.next === kept) };
  if (mine && mine.next > 0 && mine.next <= 1e9) return { salt: mine.next, held: true };
  return { salt: freshSalt, held: false };
}
