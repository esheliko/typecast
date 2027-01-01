import test from "node:test";
import assert from "node:assert/strict";
import { exactTitle, layoutSearch, pickCollections, nameTier, namesTop, personTier, youKnowFrom, type CollHit, type LibLookup } from "../../src/lib/search-intent";
import type { SearchHit } from "../../src/lib/types";

// Shapes and numbers copied from live TMDB answers.
let n = 0;
const T = (title: string, pop: number, votes: number, type: "movie" | "tv" = "movie", year = "2000"): SearchHit =>
  ({ kind: "title", key: `${type}:${++n}`, type, id: n, title, year, poster: null, rating: 7, pop, votes });
const P = (name: string, pop: number, knownFor: string[] = [], dept = "Acting"): SearchHit =>
  ({ kind: "person", id: ++n, name, photo: null, dept, knownFor, knownKeys: knownFor.map((_, i) => `movie:${n * 10 + i}`), pop });
const names = (hs: SearchHit[]) => hs.map((h) => (h.kind === "person" ? h.name : h.title));

test("nameTier ignores a leading article and ranks exact, prefix, word, partial", () => {
  assert.equal(nameTier("matrix", "The Matrix"), 4);
  assert.equal(nameTier("the matrix", "Matrix"), 4);
  assert.equal(nameTier("dune", "Dune: Part Two"), 3);
  assert.equal(nameTier("nolan", "Christopher Nolan"), 2);
  assert.equal(nameTier("la la", "La Casa de los Famosos"), 1);
  assert.equal(nameTier("matrix", "Casablanca"), 0);
});

test("a title query drops unknown people and leads with the big title", () => {
  const l = layoutSearch("matrix", [P("Matrix Naovaratpong", 0.2), P("Matrix Katindig", 0.1), T("Matrix", 2.8, 4, "tv"), T("The Matrix", 38.3, 29193), T("The Matrix Reloaded", 18.1, 12520)]);
  assert.equal(l.intent, "title");
  assert.deepEqual(names([l.top!]), ["The Matrix"]);
  assert.deepEqual(l.people, []);
  assert.ok(names(l.titles).includes("The Matrix Reloaded"));
  assert.ok(!names(l.titles).includes("Matrix"), "a 4-vote title folds");
  assert.ok(names(l.folded).includes("Matrix"));
});

test("a person query leads with the famous person, not the exact-name nobodies", () => {
  const l = layoutSearch("nolan", [P("Nolan", 0.1), P("Nolan", 0), P("Nolan North", 2), P("Christopher Nolan", 8.6, [], "Directing"), P("Jonathan Nolan", 1.6), T("Nolan's 14", 0.5, 0)]);
  assert.equal(l.intent, "person");
  assert.deepEqual(names([l.top!]), ["Christopher Nolan"]);
  assert.deepEqual(names(l.people), ["Nolan North", "Jonathan Nolan"]);
  assert.deepEqual(l.titles, []);
});

test("a famous person beats a modest film of the same name", () => {
  const l = layoutSearch("keanu", [T("Keanu", 2.7, 1191), P("Keanu Reeves", 8.9), P("Keanu", 0), P("Keanu Karim", 0.8)]);
  assert.equal(l.intent, "person");
  assert.deepEqual(names([l.top!]), ["Keanu Reeves"]);
  assert.deepEqual(names(l.titles), ["Keanu"]);
  assert.deepEqual(l.people, []);
});

test("a big title and a famous person both match: mixed, higher one on top, other under it", () => {
  const l = layoutSearch("hero", [T("Hero", 30, 9000), P("Hero Fiennes", 6)]);
  assert.equal(l.intent, "mixed");
  assert.ok(l.top && l.also);
  assert.notEqual(l.top!.kind, l.also!.kind);
});

test("an unfinished word still leads with the big title that starts with it", () => {
  const l = layoutSearch("breaking", [T("Breaking Bad", 149, 19062, "tv"), T("Breaking", 1.6, 246), T("Breaking Ground", 0, 0), P("Breaking Ground", 0)]);
  assert.equal(l.intent, "title");
  assert.deepEqual(names([l.top!]), ["Breaking Bad"]);
});

test("nothing strong: unclear, no top result, notable people kept", () => {
  const l = layoutSearch("la la", [T("La Casa de los Famosos México", 488, 84, "tv"), P("La La Anthony", 1.8), P("Alana de la Garza", 3)]);
  assert.equal(l.intent, "unclear");
  assert.equal(l.top, null);
  assert.deepEqual(l.people, [], "people who only loosely match are left out");
});

test("La La Land beats the loose matches once it is in the results", () => {
  const l = layoutSearch("la la", [T("La Casa de los Famosos México", 488, 84, "tv"), T("La Bola Negra", 143, 189), T("La La Land", 30, 17000)]);
  assert.deepEqual(names([l.top!]), ["La La Land"]);
});

test("a full obscure name still finds the person; unknown people show when nothing else exists", () => {
  assert.equal(layoutSearch("jane q smith", [P("Jane Q Smith", 0.3)]).top?.kind, "person");
  const l = layoutSearch("zzqx", [P("Zzqx Person", 0.1)]);
  assert.equal(l.intent, "unclear");
  assert.deepEqual(names(l.people), ["Zzqx Person"]);
});

test("a title you marked that matches as well becomes the top result", () => {
  const us = T("The Office", 1762, 5681, "tv", "2005"), uk = T("The Office", 10.4, 1016, "tv", "2001");
  const lib: LibLookup = (k) => (k === (uk as { key: string }).key ? { status: "watched", rich: false } : undefined);
  assert.equal((layoutSearch("the office", [us, uk]).top as { key: string }).key, (us as { key: string }).key);
  assert.equal((layoutSearch("the office", [us, uk], lib).top as { key: string }).key, (uk as { key: string }).key);
});

test("marked titles lead the grid only among real name matches", () => {
  const a = T("Dune", 39, 15908), b = T("Dune: Part Two", 44, 8922), c = T("Dune: Prophecy", 23, 679, "tv"), d = T("Frank Herbert's Dune", 6.4, 392, "tv");
  const lib: LibLookup = (k) => (k === (c as { key: string }).key ? { status: "watchlist", rich: false } : k === (d as { key: string }).key ? { status: "watched", rich: true } : undefined);
  const l = layoutSearch("dune", [a, b, c, d], lib);
  assert.deepEqual(names([l.top!]), ["Dune"], "a marked sequel does not beat the better name match");
  assert.deepEqual(names(l.titles), ["Frank Herbert's Dune", "Dune: Prophecy", "Dune: Part Two"], "rated first, then marked, then the rest");
});

test("youKnowFrom lists seen known-for titles, not watchlist ones", () => {
  const p = P("Al Pacino", 6.4, ["The Godfather Part II", "Scarface", "The Godfather"]) as Extract<SearchHit, { kind: "person" }>;
  const lib: LibLookup = (k) => (k === p.knownKeys![0] ? { status: "watched" } : k === p.knownKeys![1] ? { status: "watchlist" } : undefined);
  assert.deepEqual(youKnowFrom(p, lib), ["The Godfather Part II"]);
});

test("a half-typed surname finds the person (hitchcoc -> Alfred Hitchcock)", () => {
  assert.equal(personTier("hitchcoc", "Alfred Hitchcock"), 2);
  assert.equal(personTier("rey", "Lana Del Reynolds"), 1, "under 4 letters: too short to guess");
  assert.equal(personTier("del r", "Lana Del Rey"), 1, "multi-word stays loose");
  const l = layoutSearch("hitchcoc", [P("Alfred Hitchcock", 6.2, ["Psycho", "Vertigo"], "Directing"), P("Patricia Hitchcock", 1.2), T("Hitchcock", 12, 2000)]);
  assert.ok(l.top?.kind === "person" || l.also?.kind === "person" || l.people.some((p) => p.name === "Alfred Hitchcock"));
});

test("an unknown collection is hidden when a title matched, a known or marked one stays", () => {
  const rookie = T("The Rookie", 60, 4000, "tv", "2018");
  const lay = layoutSearch("rookie", [rookie]);
  const obscure: CollHit = { id: 1, name: "The Roaming Reporter and Rookie Detective Series", pop: 1, votes: 3, items: [{ key: "movie:900" }] };
  const bond: CollHit = { id: 2, name: "Rookie Wars Collection", pop: 40, votes: 9000, items: [{ key: "movie:901" }] };
  assert.deepEqual(pickCollections([obscure], lay), []);
  assert.deepEqual(pickCollections([obscure, bond], lay), [bond]);
  assert.deepEqual(pickCollections([obscure], lay, (k) => (k === "movie:900" ? { status: "watched" } : undefined)), [obscure]);
  assert.deepEqual(pickCollections([obscure], layoutSearch("rookie detective", [])), [obscure], "better than an empty page");
});

test("exactTitle finds a little-known film named in full that layoutSearch will not make the Top result", () => {
  const hits = [T("Rumble Fish", 3.1, 1200), T("Rumble", 20, 900), T("Rumble Fish: Making of", 0.5, 2)];
  assert.equal(layoutSearch("rumble fish", hits).top, null);
  const t = exactTitle("rumble fish", hits);
  assert.equal(t && t.title, "Rumble Fish");
  assert.equal(exactTitle("fish matrix", hits), null);
});

test("a typed year puts the title of that year first, even when the other year is better known", () => {
  const hits = [T("Dune", 60, 9000, "movie", "2021"), T("Dune", 30, 4000, "movie", "1984"), T("Dune: Part Two", 80, 5000, "movie", "2024")];
  assert.equal((layoutSearch("dune", hits).top as { year: string }).year, "2021");
  const old = [T("Dune", 30, 4000, "movie", "1984"), T("Dune", 60, 9000, "movie", "2021")];
  assert.equal((layoutSearch("dune", old, undefined, 1984).top as { year: string }).year, "1984");
});

test("a half-typed full name leads with that actor, even under the famous cut-off", () => {
  const l = layoutSearch("Toni col", [P("Toni Collette", 4.8), T("Toni Braxton: From Toni with Love... The Video Collection", 1, 5)]);
  assert.equal(l.intent, "person");
  assert.deepEqual(names([l.top!]), ["Toni Collette"]);
  assert.deepEqual(l.titles, [], "the weak title folds");
  assert.deepEqual(names([layoutSearch("steve car", [P("Steve Carr", 1.2), P("Steve Carell", 4.8)]).top!]), ["Steve Carell"]);
  assert.equal(layoutSearch("jesse pin", [P("Jesse Pinner", 0.1), T("X", 1, 9)]).top, null, "an unknown person is not a top result for a half-typed name");
  const la = layoutSearch("la la", [T("La La Land", 30, 18977), P("La La Anthony", 2.1)]);
  assert.deepEqual([la.intent, names([la.top!])[0]], ["title", "La La Land"]);
});

test("votes count: the film everyone has seen beats an unknown namesake that is popular this week", () => {
  const l = layoutSearch("love act", [T("Love Actually", 54, 3, "tv", "2021"), T("Love Actually", 33, 7885, "movie", "2003")]);
  assert.equal((l.top as { year: string }).year, "2003");
  assert.deepEqual(names([layoutSearch("sixth se", [T("Sixth Sense", 24, 19, "tv"), T("The Sixth Sense", 18, 13852)]).top!]), ["The Sixth Sense"]);
});

test("the people strip is ordered by how known they are", () => {
  assert.deepEqual(names(layoutSearch("collette", [P("Collette Wolfe", 2.1), P("Toni Collette", 4.8)]).people), ["Toni Collette", "Collette Wolfe"]);
});

test("namesTop: only when the whole text is the start of a known top result's name", () => {
  assert.ok(namesTop("Toni col", P("Toni Collette", 4.8)));
  assert.ok(namesTop("the godf", T("The Godfather", 56, 24314)));
  assert.ok(!namesTop("walter white", P("Walter White", 0.1)), "the character is meant, not the extra");
  assert.ok(!namesTop("emmy rossum fiona", P("Emmy Rossum", 6)), "a word is left over for the role");
  assert.ok(!namesTop("sheldon penny", null));
});
