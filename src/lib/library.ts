import { cache } from "react";
import { supabaseServer } from "./supabase/server";
import { normalizeDetails } from "./details";
import { getEpisodeFacts } from "./tmdb";
import { newEpisodeSince } from "./new-episode";
import { tzOf } from "./today";
import { syncLetterboxd } from "./letterboxd";
import { fetchAll } from "./paginate";
import type { LibItem, Profile } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
function toItem(r: any): LibItem & { checkedAt: number } {
  return {
    key: `${r.tmdb_type}:${r.tmdb_id}`, type: r.tmdb_type, id: r.tmdb_id, title: r.title, year: r.year ?? "", poster: r.poster_path ?? null,
    status: r.status, priority: r.priority === "must" ? "must" : "someday", rating: r.rating ?? 0, note: r.note ?? "",
    progress: r.progress_season ? { s: r.progress_season, e: r.progress_episode ?? 1 } : null,
    added: Date.parse(r.added_at) || 0,
    updated: Date.parse(r.updated_at) || Date.parse(r.added_at) || 0,
    watchedAt: r.watched_at ? Date.parse(r.watched_at) : null,
    newEp: r.status === "watching" && r.new_episode_at && r.new_episode_s ? { at: String(r.new_episode_at).slice(0, 10), s: r.new_episode_s, e: r.new_episode_e ?? 1, season: !!r.new_season } : null,
    stoppedMin: r.stopped_min > 0 ? r.stopped_min : null, stoppedOf: r.stopped_of > 0 ? r.stopped_of : null,
    checkedAt: r.checked_at ? Date.parse(r.checked_at) : 0,
  };
}

/** The signed-in user's rows, newest first, with the bookkeeping the new-episode check needs. Cached per request. */
const getLibraryRaw = cache(async () => {
  const sb = await supabaseServer();
  // Paged: one request returns at most the project's max_rows (1000 by default). The tie-breakers make the order total so pages never overlap.
  const rows = await fetchAll<any>((from, to) => sb.from("library_items").select("*")
    .order("added_at", { ascending: false }).order("tmdb_type").order("tmdb_id").range(from, to));
  return rows.map(toItem);
});

/** The signed-in user's id (from the signed token, no round trip), or null. Cached per request. */
export const currentUid = cache(async (): Promise<string | null> => {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getClaims();
  return (data?.claims?.sub as string | undefined) ?? null;
});

/** One title's row, or null. A single small query, so the popup does not wait for the whole library. Cached per request. */
export const getLibraryItem = cache(async (key: string): Promise<LibItem | null> => {
  const [type, id] = key.split(":");
  const sb = await supabaseServer();
  const { data, error } = await sb.from("library_items").select("*").eq("tmdb_type", type).eq("tmdb_id", Number(id)).limit(1);
  // A failed read is not "not in the library": callers that must stay safe (the spoiler line) need to tell the two apart.
  if (error) throw new Error(error.message);
  const r: any = data?.[0];
  if (!r) return null;
  const out: LibItem & { checkedAt?: number } = toItem(r);
  delete out.checkedAt;
  return out;
});

/** The signed-in user's library, newest first. Cached per request. Never waits on TMDB: the new-episode check runs separately (see recheckEpisodes). */
export const getLibrary = cache(async (): Promise<LibItem[]> => {
  const items = await getLibraryRaw();
  return items.map((it) => {
    const out: LibItem & { checkedAt?: number } = { ...it };
    delete out.checkedAt;
    return out;
  });
});

/**
 * Moves watched series with a newer episode back to Watching, with a "New episode" flag. Runs behind a Suspense boundary after the page has been
 * sent, so it never delays what you see. Returns true when something moved, so the page can refresh itself.
 */
export async function recheckEpisodes(): Promise<boolean> {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getClaims();
  const uid = data?.claims?.sub;
  // The Letterboxd check is opt-in: it returns at once unless a username is saved, and runs at most every six hours.
  const [moved, lb] = await Promise.all([
    returnNewEpisodes(sb, await getLibraryRaw(), tzOf((await getProfile()).country)),
    uid ? syncLetterboxd(sb, uid, false, tzOf((await getProfile()).country)).catch(() => null) : null,
  ]);
  return moved.size > 0 || (lb?.added ?? 0) + (lb?.updated ?? 0) > 0;
}

const RECHECK_MS = 12 * 3600 * 1000;
const MAX_CHECKS = 20;

/** Watched series with an episode aired after the day they were marked go back to Watching, flagged with that episode. Returns the keys moved. */
async function returnNewEpisodes(sb: Awaited<ReturnType<typeof supabaseServer>>, items: (LibItem & { checkedAt: number })[], tz: string): Promise<Set<string>> {
  const moved = new Set<string>();
  const now = Date.now();
  const due = items.filter((i) => i.type === "tv" && i.status === "watched" && i.watchedAt && now - i.checkedAt > RECHECK_MS).slice(0, MAX_CHECKS);
  await Promise.all(due.map(async (i) => {
    try {
      const ne = newEpisodeSince(i.watchedAt!, await getEpisodeFacts(i.id), tz);
      const at = new Date().toISOString();
      const q = (v: Record<string, unknown>) => sb.from("library_items").update(v).eq("tmdb_type", "tv").eq("tmdb_id", i.id).eq("status", "watched");
      if (!ne) { await q({ checked_at: at }); return; }
      const back = { status: "watching", checked_at: at };
      let { error } = await q({ ...back, new_episode_at: ne.at, new_episode_s: ne.s, new_episode_e: ne.e, new_season: ne.season });
      // Migration 0008 not applied yet (no such column): still move it to Watching, just without the flag.
      if (error && /new_episode|new_season/.test(error.message)) ({ error } = await q(back));
      if (!error) moved.add(i.key);
    } catch { /* TMDB hiccup: try again next visit */ }
  }));
  return moved;
}

export const getProfile = cache(async (): Promise<Profile> => {
  const sb = await supabaseServer();
  const { data } = await sb.from("profiles").select("*");
  const r: any = data?.[0];
  return { country: r?.country ?? "US", services: r?.services ?? [], serviceNames: r?.service_names ?? {}, details: normalizeDetails(r?.detail_order),
    letterboxd: r?.letterboxd_user ? { user: r.letterboxd_user, syncedAt: r.letterboxd_synced_at ? Date.parse(r.letterboxd_synced_at) : null, error: r.letterboxd_error ?? null } : null };
});

/** The signed-in user's calendar feed token. `available` is false while migration 0009 is not applied, and the Settings card stays hidden. */
export async function getCalendarToken(): Promise<{ available: boolean; token: string | null }> {
  try {
    const sb = await supabaseServer();
    const { data, error } = await sb.from("profiles").select("calendar_token").limit(1);
    if (error) return { available: false, token: null };
    return { available: true, token: (data?.[0] as { calendar_token?: string | null } | undefined)?.calendar_token ?? null };
  } catch { return { available: false, token: null }; }
}
