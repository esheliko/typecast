import test from "node:test";
import assert from "node:assert/strict";
import { scrollKey } from "../../src/lib/scroll-key";

test("each list on a page has its own place; both spellings of For you are one", () => {
  assert.notEqual(scrollKey("/", "?list=top"), scrollKey("/", ""));
  assert.equal(scrollKey("/", "?list=foryou"), scrollKey("/", ""));
  assert.notEqual(scrollKey("/library", "?f=watching"), scrollKey("/library", ""));
  assert.equal(scrollKey("/library", "?k=tv&f=watching"), scrollKey("/library", "?f=watching&k=tv"));
});
