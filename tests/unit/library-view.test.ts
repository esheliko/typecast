import test from "node:test";
import assert from "node:assert/strict";
import { matchesQuery, orderWatching, watchedMonth } from "../../src/lib/library-view";
import type { LibItem } from "../../src/lib/types";

const it = (o: Partial<LibItem>): LibItem => ({ key: "tv-1", type: "tv", id: 1, title: "T", year: "2020", poster: null, status: "watching", priority: "someday", rating: 0, note: "", progress: null, added: 0, watchedAt: null, updated: 0, ...o }) as LibItem;

test("filter matches title, year and note", () => {
  const l = it({ title: "Severance", year: "2022", note: "Recommended by Dana" });
  assert.ok(matchesQuery(l, "sever"));
  assert.ok(matchesQuery(l, "2022"));
  assert.ok(matchesQuery(l, "dana"));
  assert.ok(matchesQuery(l, "  "));
  assert.ok(!matchesQuery(l, "1999"));
});

test("Watching order: new episode first, then most recently progressed, no place last", () => {
  const none = it({ key: "a", updated: 99 });
  const old = it({ key: "b", progress: { s: 1, e: 1 }, updated: 10 });
  const recent = it({ key: "c", progress: { s: 1, e: 2 }, updated: 50 });
  const fresh = it({ key: "d", progress: { s: 1, e: 2 }, updated: 5, newEp: { kind: "episode" } as never });
  assert.deepEqual(orderWatching([none, old, recent, fresh]).map((l) => l.key), ["d", "c", "b", "a"]);
});

test("watchedMonth is stable", () => {
  assert.equal(watchedMonth(Date.UTC(2025, 2, 15)), "Mar 2025");
  assert.equal(watchedMonth(null), null);
});
