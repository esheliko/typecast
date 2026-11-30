import test from "node:test";
import assert from "node:assert/strict";
import { editDistance, fuzzyQueries, pickFuzzy } from "../../src/lib/fuzzy";

test("edit distance counts a swap as one", () => {
  assert.equal(editDistance("interstellar", "intersteller"), 1);
  assert.equal(editDistance("teh", "the"), 1);
  assert.ok(editDistance("abc", "xyzxyz", 2) > 2);
});

test("fuzzyQueries builds at most two cheap queries", () => {
  assert.deepEqual(fuzzyQueries("abc"), []);
  assert.ok(fuzzyQueries("intersteller").length <= 2);
  assert.ok(fuzzyQueries("intersteller").includes("intersteler"));
  assert.ok(fuzzyQueries("the godfater").length <= 2);
});

test("pickFuzzy takes the closest, the popular one on a tie, nothing when far or identical", () => {
  assert.equal(pickFuzzy("intersteller", [{ name: "Inter Milan", pop: 90 }, { name: "Interstellar", pop: 50 }]), "Interstellar");
  assert.equal(pickFuzzy("intersteller", [{ name: "Casablanca" }]), null);
  assert.equal(pickFuzzy("dune", [{ name: "Dune" }]), null);
});
