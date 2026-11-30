import test from "node:test";
import assert from "node:assert/strict";
import { castHead } from "../../src/lib/cast-head";
import { setWatchMin, type Watch } from "../../src/lib/watching";

const row = (id: number, known = false) => ({ id, hits: known ? [{}] : [] });
const ids = (l: { id: number }[]) => l.map((x) => x.id);

test("castHead: known people first, in billing order, then fill to the head size", () => {
  const list = Array.from({ length: 30 }, (_, i) => row(i, i === 12 || i === 14));
  const { head, tail } = castHead(list, 10);
  assert.deepEqual(ids(head).slice(0, 2), [12, 14]);
  assert.equal(head.length, 10);
  assert.deepEqual(ids(head).slice(2), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(tail.length, 20);
});

test("castHead: everyone you know shows even when that is more than the head size", () => {
  const list = Array.from({ length: 30 }, (_, i) => row(i, i < 14));
  assert.equal(castHead(list, 10).head.filter((c) => c.hits.length).length, 14);
});

test("castHead: a short tail is shown in full (16 rows, no button revealing 6)", () => {
  const list = Array.from({ length: 16 }, (_, i) => row(i, i === 13 || i === 15));
  const { head, tail } = castHead(list, 10);
  assert.equal(tail.length, 0);
  assert.deepEqual(ids(head).slice(0, 2), [13, 15]);
  assert.equal(head.length, 16);
});

test("castHead: the billing order is untouched while the library is loading", () => {
  const list = Array.from({ length: 30 }, (_, i) => row(i));
  assert.deepEqual(castHead(list, 0), { head: list, tail: [] });
});

test("setWatchMin: typed minutes, clamped to 0..runtime", () => {
  const w = { key: "movie:1", type: "movie", id: 1, title: "x", started: 0, runtime: 100 } as unknown as Watch;
  const now = 10_000_000;
  assert.equal(setWatchMin(w, 47, now).started, now - 47 * 60000);
  assert.equal(setWatchMin(w, -5, now).started, now);
  assert.equal(setWatchMin(w, 500, now).started, now - 100 * 60000);
});

test("setWatchMin: a paused clock stays paused at the typed time", () => {
  const p = { key: "movie:1", type: "movie", id: 1, title: "x", started: 0, runtime: 100, paused: 5_000_000 } as unknown as Watch;
  const r = setWatchMin(p, 20, 9_999_999);
  assert.equal(r.started, 5_000_000 - 20 * 60000);
  assert.equal(r.paused, 5_000_000);
});
