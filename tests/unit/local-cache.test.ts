import test from "node:test";
import assert from "node:assert/strict";
import { localGet, localSet } from "../../src/lib/local-cache";

class Mem { m = new Map<string, string>(); get length() { return this.m.size; } key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }

test("kept values come back until they are too old; no storage means no cache", () => {
  assert.equal(localGet("x", "k", 1000), undefined); // no localStorage in node
  (globalThis as { localStorage?: unknown }).localStorage = new Mem();
  localSet("imdb", "movie:1", 7.8, 1_000);
  localSet("imdb", "movie:2", null, 1_000);
  assert.equal(localGet("imdb", "movie:1", 500, 1_400), 7.8);
  assert.equal(localGet("imdb", "movie:2", 500, 1_400), null);
  assert.equal(localGet("imdb", "movie:1", 500, 1_600), undefined);
  assert.equal(localGet("franchise", "movie:1", 500, 1_400), undefined);
  delete (globalThis as { localStorage?: unknown }).localStorage;
});
