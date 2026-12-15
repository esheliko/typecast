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

/** The full upsert row for a status mark. `keepDate` leaves `watched_at` as it is (Undo back to Watched). */
export function statusRow(
  userId: string,
  item: { type: MediaType; id: number; title: string; year: string; poster: string | null },
  status: Status,
  priority: Priority | undefined,
  nowIso: string,
  keepDate = false,
): Record<string, unknown> {
  return {
    user_id: userId, tmdb_type: item.type, tmdb_id: item.id, title: item.title, year: item.year, poster_path: item.poster, status,
    ...(priority ? { priority } : {}),
    // `keepDate`: an Undo that puts a title back to Watched keeps the date it was first watched (other statuses never clear it).
    ...(status === "watched" ? { ...(keepDate ? {} : { watched_at: nowIso }), checked_at: null } : {}),
    ...statusCleanup(item.type, status),
    updated_at: nowIso,
  };
}

/** Progress at or past the flagged new episode settles the flag: the columns to add to the progress write (none otherwise). */
export function progressCleanup(progress: { s: number; e: number } | null, flag: { new_episode_s?: number | null; new_episode_e?: number | null } | null | undefined): Record<string, unknown> {
  if (!progress || !flag?.new_episode_s) return {};
  return progressPassed(progress, { s: flag.new_episode_s, e: flag.new_episode_e ?? 1 }) ? NEW_EP_CLEARED : {};
}

const GROUPS = [Object.keys(NEW_EP_CLEARED), Object.keys(STOPPED_CLEARED)];

/**
 * Did a write fail because a clean-up column is missing (migration 0008 or 0010 not applied to that database)? Then the
 * caller retries with `withoutCleanup`: the mark itself must never be lost to an optional column.
 */
export function missingCleanupColumn(message: string | undefined | null): boolean {
  return !!message && GROUPS.some((g) => g.some((c) => message.includes(c)));
}

/** The same row without the clean-up group the error names (all clean-up columns when no message is given). */
export function withoutCleanup(row: Record<string, unknown>, message?: string | null): Record<string, unknown> {
  const drop = GROUPS.filter((g) => !message || g.some((c) => message.includes(c))).flat();
  return Object.fromEntries(Object.entries(row).filter(([k]) => !drop.includes(k)));
}
