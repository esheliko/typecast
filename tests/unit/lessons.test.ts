// Keeps the learning loop in shape (rule `learn`): LESSONS.md stays short enough that every session reads it,
// each active lesson says why it exists, and the improvement log's rows stay well formed.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const lessons = readFileSync("LESSONS.md", "utf8");
const section = (text: string, name: string) => (text.split(/^## /m).find((s) => s.startsWith(name)) ?? "");

test("LESSONS.md stays short: at most 10 active lessons and 4 KB", () => {
  const active = section(lessons, "Active").split("\n").filter((l) => l.startsWith("- "));
  assert.ok(active.length > 0, "no active lessons");
  assert.ok(active.length <= 10, `${active.length} active lessons; merge or graduate some (max 10)`);
  assert.ok(Buffer.byteLength(lessons) <= 4096, `LESSONS.md is ${Buffer.byteLength(lessons)} bytes; prune it (max 4096)`);
});

test("every active lesson has a unique L-number, a why and a date", () => {
  const seen = new Set<string>();
  for (const l of section(lessons, "Active").split("\n").filter((x) => x.startsWith("- "))) {
    const id = l.match(/^- \*\*(L\d+) · /)?.[1];
    assert.ok(id, `lesson without an L-number: ${l.slice(0, 60)}`);
    assert.ok(!seen.has(id), `duplicate ${id}`);
    seen.add(id);
    assert.match(l, /_Why:_ /, `${id} has no _Why:_`);
    assert.match(l, /\(\d{4}-\d{2}-\d{2}\)$/, `${id} must end with its date (YYYY-MM-DD)`);
  }
});

test("improvement log rows have six cells and a date", () => {
  const rows = readFileSync("process/improvement-log.md", "utf8").split("\n").filter((l) => /^\| \d/.test(l));
  assert.ok(rows.length > 0, "no rows");
  for (const r of rows) {
    assert.equal(r.split("|").length - 2, 6, `row needs 6 cells: ${r}`);
    assert.match(r, /^\| \d{4}-\d{2}-\d{2} \|/);
  }
});
