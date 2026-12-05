import test from "node:test";
import assert from "node:assert/strict";
import { NEW_EP_CLEARED, STOPPED_CLEARED, progressCleanup, statusCleanup, statusRow } from "../../src/lib/mark-write";

const NOW = "2026-12-05T12:00:00.000Z";
const film = { type: "movie" as const, id: 603, title: "The Matrix", year: "1999", poster: "/m.jpg" };
const show = { type: "tv" as const, id: 1396, title: "Breaking Bad", year: "2008", poster: null };

test("a status mark settles the new-episode flag unless it is Watching", () => {
  assert.deepEqual(statusCleanup("tv", "watching"), {});
  assert.deepEqual(statusCleanup("tv", "watched"), NEW_EP_CLEARED);
  assert.deepEqual(statusCleanup("tv", "partial"), NEW_EP_CLEARED);
  assert.deepEqual(statusCleanup("tv", "watchlist"), NEW_EP_CLEARED);
});

test("only a film marked Watched drops its stopped time", () => {
  assert.deepEqual(statusCleanup("movie", "watched"), { ...NEW_EP_CLEARED, ...STOPPED_CLEARED });
  assert.ok(!("stopped_min" in statusCleanup("movie", "watching")));
  assert.ok(!("stopped_min" in statusCleanup("tv", "watched")));
});

test("statusRow is the whole write in one row", () => {
  const r = statusRow("u1", film, "watched", undefined, NOW);
  assert.equal(r.user_id, "u1");
  assert.equal(r.tmdb_type, "movie");
  assert.equal(r.tmdb_id, 603);
  assert.equal(r.watched_at, NOW);
  assert.equal(r.checked_at, null);
  assert.equal(r.stopped_min, null);
  assert.equal(r.new_episode_at, null);
  assert.equal(r.updated_at, NOW);
  assert.ok(!("priority" in r));
  const w = statusRow("u1", show, "watching", "must", NOW);
  assert.equal(w.priority, "must");
  assert.ok(!("watched_at" in w), "Watching keeps the old watched date");
  assert.ok(!("new_episode_at" in w), "Watching keeps the new-episode flag");
});

test("progress settles the flag only at or past the new episode", () => {
  const flag = { new_episode_s: 3, new_episode_e: 4 };
  assert.deepEqual(progressCleanup({ s: 3, e: 3 }, flag), {});
  assert.deepEqual(progressCleanup({ s: 3, e: 4 }, flag), NEW_EP_CLEARED);
  assert.deepEqual(progressCleanup({ s: 4, e: 1 }, flag), NEW_EP_CLEARED);
  assert.deepEqual(progressCleanup({ s: 3, e: 9 }, { new_episode_s: null, new_episode_e: null }), {});
  assert.deepEqual(progressCleanup({ s: 3, e: 9 }, null), {});
  assert.deepEqual(progressCleanup({ s: 2, e: 1 }, { new_episode_s: 2, new_episode_e: null }), NEW_EP_CLEARED, "a missing episode means the season's first");
});
