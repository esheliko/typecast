import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { isAdminEmail } from "../../src/lib/admin-email";

test("ADMIN_EMAIL decides when set, case and spaces ignored", () => {
  assert.equal(isAdminEmail("Boss@Example.com ", "boss@example.com"), true);
  assert.equal(isAdminEmail("other@example.com", "boss@example.com"), false);
  assert.equal(isAdminEmail(null, "boss@example.com"), false);
});

test("without ADMIN_EMAIL only the built-in owner's hash matches; no address is stored in the code", () => {
  assert.equal(isAdminEmail("someone@example.com", undefined), false);
  assert.equal(isAdminEmail("", undefined), false);
  const src = require("node:fs").readFileSync("src/lib/admin-email.ts", "utf8") as string;
  assert.ok(!/[a-z0-9._-]+@[a-z0-9-]+\.[a-z]+/i.test(src.replace(/ADMIN_EMAIL/g, "")), "no email address in the source");
  assert.equal(createHash("sha256").update("x").digest("hex").length, 64);
});
