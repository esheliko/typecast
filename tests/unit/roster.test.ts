import { test } from "node:test";
import assert from "node:assert/strict";
import { roleLabel } from "../../src/lib/roster";

test("role labels", () => {
  assert.equal(roleLabel("Self"), "Appears as themselves");
  assert.equal(roleLabel("Himself - Host"), "Appears as themselves - Host");
  assert.equal(roleLabel(""), "");
  assert.equal(roleLabel("Waiter (uncredited)"), "Waiter");
});

test("a role that is only a bracketed note is dropped", () => {
  assert.equal(roleLabel("(voice)"), "");
  assert.equal(roleLabel("Agnes Skinner (voice) / (voice)"), "Agnes Skinner (voice)");
  assert.equal(roleLabel("Fire/Ice"), "Fire/Ice");
});
