import test from "node:test";
import assert from "node:assert/strict";
import { guessCountry, looksUnchosen } from "../../src/lib/geo-country";

test("guessCountry prefers the IP country", () => { assert.equal(guessCountry("il", "en-US"), "IL"); });
test("guessCountry ignores unknown IP codes, then reads Accept-Language", () => {
  assert.equal(guessCountry("XX", "he-IL,he;q=0.9,en;q=0.8"), "IL");
  assert.equal(guessCountry(null, "en;q=0.9,fr-CA"), "CA");
});
test("guessCountry is null when nothing says", () => { assert.equal(guessCountry(null, "en"), null); assert.equal(guessCountry("", null), null); });
test("looksUnchosen only for the database default", () => {
  assert.equal(looksUnchosen("US", []), true);
  assert.equal(looksUnchosen("US", [8]), false);
  assert.equal(looksUnchosen("GB", []), false);
});
