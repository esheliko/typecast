import test from "node:test";
import assert from "node:assert/strict";
import { shareCalls } from "../../src/lib/shared-call";

test("the same question at the same time is one lookup, kept briefly; another question is its own", async () => {
  let n = 0, t = 0;
  const ask = shareCalls(async (q: string) => { n++; return q + n; }, { holdMs: 100, now: () => t });
  assert.deepEqual(await Promise.all([ask("a"), ask("a"), ask("b")]), ["a1", "a1", "b2"]);
  t = 99; assert.equal(await ask("a"), "a1");
  t = 100; assert.equal(await ask("a"), "a3");
});

test("a failed lookup is asked again, and the oldest answers make room", async () => {
  let n = 0;
  const ask = shareCalls(async (q: string) => { n++; if (n === 1) throw new Error("down"); return q; }, { max: 2 });
  await assert.rejects(ask("a"));
  await ask("a"); assert.equal(n, 2);
  await ask("b"); await ask("c"); await ask("a"); assert.equal(n, 5); // "a" had been dropped
});
