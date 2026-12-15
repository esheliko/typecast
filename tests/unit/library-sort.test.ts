import test from "node:test";
import assert from "node:assert/strict";
import { SORTS, isSort, orderItems } from "../../src/lib/library-sort";

test("isSort accepts every defined sort key and nothing else", () => {
  for (const [k] of SORTS) assert.equal(isSort(k), true, k);
  for (const bad of [undefined, "", "Added", "random", "__proto__"]) assert.equal(isSort(bad), false, String(bad));
});

test("the default sort key exists", () => assert.ok(isSort("watched")));
import type { LibItem } from "../../src/lib/types";
const it = (title: string, rating: number, year = "2000"): LibItem => ({ title, rating, year } as LibItem);
const items = [it("B", 3), it("A", 0), it("C", 5), it("D", 0)];
const names = (l: LibItem[]) => l.map((x) => x.title).join("");

test("default order is kept, flip reverses it", () => {
  assert.equal(names(orderItems(items, "added", false, "any")), "BACD");
  assert.equal(names(orderItems(items, "added", true, "any")), "DCAB");
});
test("sort by rating, flipped puts your lowest rated first and unrated titles stay last", () => {
  assert.equal(names(orderItems(items, "rating", false, "any")), "CBAD");
  // Was "DABC" (unrated first). The "Unrated" filter is the way to see those; flipping is for your lowest rated.
  assert.equal(names(orderItems(items, "rating", true, "any")), "BCAD");
});
test("flipped Last watched and year sorts keep titles with no date or year last", () => {
  const w = (title: string, watchedAt: number | null, year = "2000"): LibItem => ({ title, rating: 0, year, watchedAt } as LibItem);
  const l = [w("A", 300), w("B", null), w("C", 100), w("D", 200, "")];
  assert.equal(names(orderItems(l, "watched", false, "any")), "ADCB");
  assert.equal(names(orderItems(l, "watched", true, "any")), "CDAB");
  assert.equal(names(orderItems(l, "year", true, "any")), "CBAD", "no year stays last, the rest reverse (ties reverse too)");
});
test("unrated keeps only unrated titles, still sortable and flippable", () => {
  assert.equal(names(orderItems(items, "title", false, "none")), "AD");
  assert.equal(names(orderItems(items, "title", true, "none")), "DA");
});
