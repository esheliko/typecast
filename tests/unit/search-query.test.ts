import test from "node:test";
import assert from "node:assert/strict";
import { parseQuery } from "../../src/lib/search-query";

test("a trailing year is cut off and kept", () => {
  assert.deepEqual(parseQuery("dune 2021", 2026), { text: "dune", year: 2021, hebrew: false });
  assert.equal(parseQuery("Dune (2021)", 2026).year, 2021);
  assert.equal(parseQuery("dune", 2026).year, undefined);
});

test("a year that is part of the title stays: far future, or nothing else typed", () => {
  assert.deepEqual(parseQuery("blade runner 2049", 2026), { text: "blade runner 2049", hebrew: false });
  assert.deepEqual(parseQuery("1917", 2026), { text: "1917", hebrew: false });
  assert.equal(parseQuery("2012 2009", 2026).text, "2012");
});

test("episode codes: s03e09, 8x6, season 3 episode 9", () => {
  assert.deepEqual(parseQuery("succession s03e09", 2026).ep, { s: 3, e: 9 });
  assert.equal(parseQuery("succession s03e09", 2026).text, "succession");
  assert.deepEqual(parseQuery("game of thrones 8x6", 2026), { text: "game of thrones", ep: { s: 8, e: 6 }, hebrew: false });
  assert.deepEqual(parseQuery("friends season 3 episode 4", 2026).ep, { s: 3, e: 4 });
  assert.deepEqual(parseQuery("S01E02 the bear", 2026).ep, { s: 1, e: 2 });
});

test("an episode code with no title, or s00, is not an episode query", () => {
  assert.equal(parseQuery("s03e09", 2026).ep, undefined);
  assert.equal(parseQuery("show s00e01", 2026).ep, undefined);
});

test("year and episode together", () => {
  const p = parseQuery("the office 2005 s02e01", 2026);
  assert.deepEqual([p.text, p.year, p.ep], ["the office", 2005, { s: 2, e: 1 }]);
});

test("Hebrew letters are noticed", () => {
  assert.equal(parseQuery("ינשוף", 2026).hebrew, true);
  assert.equal(parseQuery("owl", 2026).hebrew, false);
});

test("a season with no episode keeps the series words", () => {
  assert.deepEqual(parseQuery("breaking bad s2", 2026), { text: "breaking bad", season: 2, hebrew: false });
  assert.equal(parseQuery("game of thrones season 2", 2026).text, "game of thrones");
  assert.equal(parseQuery("game of thrones season 2", 2026).season, 2);
  assert.equal(parseQuery("severance s02e04", 2026).season, undefined);
  assert.equal(parseQuery("s2", 2026).season, undefined);
});
