import { test } from "node:test";
import assert from "node:assert/strict";
import { keptSalt, saltCookie, FY_COOKIE } from "../../src/lib/foryou-salt";

test("keptSalt reads only a valid salt", () => {
  assert.equal(keptSalt("123456"), 123456);
  assert.equal(keptSalt(undefined), null);
  assert.equal(keptSalt(""), null);
  assert.equal(keptSalt("0"), null);
  assert.equal(keptSalt("12a"), null);
  assert.equal(keptSalt("2000000000"), null);
});

test("saltCookie keeps the salt for ten minutes", () => {
  assert.match(saltCookie(42), new RegExp(`^${FY_COOKIE}=42; path=/; max-age=600`));
});
