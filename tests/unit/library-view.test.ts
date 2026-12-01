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

import { NO_FILTERS, activeCount, applyFilters, cleanDecade, cleanYear, decadeOf, decadesIn, watchedYears } from "../../src/lib/library-view";
import { byRating } from "../../src/lib/library-sort";

test("extra filters: must, note, watched year and decade combine (AND) and keep order", () => {
  const a = it({ key: "a", status: "watchlist", priority: "must", year: "1994", note: "" });
  const b = it({ key: "b", status: "watchlist", priority: "someday", year: "1999", note: "friend said so" });
  const c = it({ key: "c", status: "watched", priority: "must", year: "2003", note: "  ", watchedAt: Date.UTC(2025, 10, 3) });
  const d = it({ key: "d", status: "watched", year: "1998", note: "x", watchedAt: Date.UTC(2024, 0, 1) });
  const all = [a, b, c, d];
  const keys = (l: LibItem[]) => l.map((x) => x.key).join("");
  assert.equal(applyFilters(all, NO_FILTERS), all);
  assert.equal(keys(applyFilters(all, { ...NO_FILTERS, must: true })), "a"); // "must" only counts on the To watch list
  assert.equal(keys(applyFilters(all, { ...NO_FILTERS, note: true })), "bd"); // blank notes do not count
  assert.equal(keys(applyFilters(all, { ...NO_FILTERS, watchedYear: "2025" })), "c");
  assert.equal(keys(applyFilters(all, { ...NO_FILTERS, decade: "1990" })), "abd");
  assert.equal(keys(applyFilters(all, { ...NO_FILTERS, decade: "1990", note: true })), "bd");
});

test("decades, years and the active-filter count", () => {
  assert.equal(decadeOf("1994"), "1990");
  assert.equal(decadeOf(""), "");
  assert.equal(decadeOf("n/a"), "");
  assert.equal(cleanYear("2025"), "2025");
  assert.equal(cleanYear("abc"), "");
  assert.equal(cleanDecade("1990"), "1990");
  assert.equal(cleanDecade("1994"), "");
  const items = [it({ year: "2003", watchedAt: Date.UTC(2025, 5, 1) }), it({ year: "1994", watchedAt: Date.UTC(2023, 5, 1) }), it({ year: "1999", watchedAt: null })];
  assert.deepEqual(decadesIn(items), ["2000", "1990"]);
  assert.deepEqual(watchedYears(items), ["2025", "2023"]);
  assert.equal(activeCount(NO_FILTERS, "any"), 0);
  assert.equal(activeCount({ must: true, note: true, watchedYear: "2025", decade: "1990" }, "4"), 5);
});

test("rating filter: N means N stars or more, unrated is its own choice", () => {
  const l = [it({ key: "a", rating: 5 }), it({ key: "b", rating: 3 }), it({ key: "c", rating: 0 })];
  assert.equal(byRating(l, "4").map((x) => x.key).join(""), "a");
  assert.equal(byRating(l, "3").map((x) => x.key).join(""), "ab");
  assert.equal(byRating(l, "none").map((x) => x.key).join(""), "c");
});
