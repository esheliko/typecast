import test from "node:test";
import assert from "node:assert/strict";
import { bestFix, editDistance, fuzzyQueries, pickFuzzy } from "../../src/lib/fuzzy";

test("edit distance counts a swap as one", () => {
  assert.equal(editDistance("interstellar", "intersteller"), 1);
  assert.equal(editDistance("teh", "the"), 1);
  assert.ok(editDistance("abc", "xyzxyz", 2) > 2);
});

test("fuzzyQueries builds at most three cheap queries", () => {
  assert.deepEqual(fuzzyQueries("abc"), []);
  assert.ok(fuzzyQueries("intersteller").length <= 3);
  assert.ok(fuzzyQueries("intersteller").includes("intersteler"));
  assert.ok(fuzzyQueries("the godfater").length <= 3);
});

test("pickFuzzy takes the closest, the popular one on a tie, nothing when far or identical", () => {
  assert.equal(pickFuzzy("intersteller", [{ name: "Inter Milan", pop: 90 }, { name: "Interstellar", pop: 50 }]), "Interstellar");
  assert.equal(pickFuzzy("intersteller", [{ name: "Casablanca" }]), null);
  assert.equal(pickFuzzy("dune", [{ name: "Dune" }]), null);
});

test("fuzzyQueries also shortens the longest other word (a typo in the first word)", () => {
  assert.ok(fuzzyQueries("breakin bad").includes("break bad"));
});

test("bestFix: a close answer wins at once, otherwise the closer of the two, nothing when both are empty", async () => {
  const later = <T,>(v: T, ms: number) => new Promise<T>((r) => setTimeout(() => r(v), ms));
  assert.equal(await bestFix("breakin bad", later("Breaking Bad Wiki", 200), later("Breaking Bad", 0)), "Breaking Bad");
  assert.equal(await bestFix("shoguun xx", later("Shogun xxxx", 0), later("Shogun xxx", 20)), "Shogun xxx");
  assert.equal(await bestFix("zzz", later(null, 0), Promise.reject(new Error("x"))), null);
  assert.equal(await bestFix("zzz"), null);
});
