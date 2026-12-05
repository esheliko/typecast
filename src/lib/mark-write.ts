import type { MediaType, Priority, Status } from "./types";
import { progressPassed } from "./new-episode";

/**
 * The columns a quick mark writes, so each mark is ONE database write (docs/features/marks.md). Pure, unit tested.
 * The follow-up clean-ups that used to be separate writes (new-episode flag, a film's stopped time) ride in the same row.
 */

/** Clears the "New episode" flag. */
export const NEW_EP_CLEARED = { new_episode_at: null, new_episode_s: null, new_episode_e: null, new_season: false } as const;
/** Clears a film's stopped time (docs/features/film-resume.md). */
export const STOPPED_CLEARED = { stopped_min: null, stopped_of: null } as const;

/** Extra columns for a status mark: off Watching settles the new episode; a film marked Watched drops its stopped time. */
export function statusCleanup(type: MediaType, status: Status): Record<string, unknown> {
  return {
    ...(status !== "watching" ? NEW_EP_CLEARED : {}),
    ...(status === "watched" && type === "movie" ? STOPPED_CLEARED : {}),
  };
}

/** The full upsert row for a status mark. */
export function statusRow(
  userId: string,
  item: { type: MediaType; id: number; title: string; year: string; poster: string | null },
  status: Status,
  priority: Priority | undefined,
  nowIso: string,
): Record<string, unknown> {
  return {
    user_id: userId, tmdb_type: item.type, tmdb_id: item.id, title: item.title, year: item.year, poster_path: item.poster, status,
    ...(priority ? { priority } : {}),
    ...(status === "watched" ? { watched_at: nowIso, checked_at: null } : {}),
    ...statusCleanup(item.type, status),
    updated_at: nowIso,
  };
}

/** Progress at or past the flagged new episode settles the flag: the columns to add to the progress write (none otherwise). */
export function progressCleanup(progress: { s: number; e: number } | null, flag: { new_episode_s: number | null; new_episode_e: number | null } | null | undefined): Record<string, unknown> {
  if (!progress || !flag?.new_episode_s) return {};
  return progressPassed(progress, { s: flag.new_episode_s, e: flag.new_episode_e ?? 1 }) ? NEW_EP_CLEARED : {};
}
