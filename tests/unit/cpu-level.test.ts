import test from "node:test";
import assert from "node:assert/strict";
import { atLeast, blocked, budgetMs, cycleDay, DEFAULT_BUDGET_MIN, levelFor, levelFromCookie, parseLevel, windowStart } from "../../src/lib/cpu-level";

const B = 150 * 60_000; // a 150-minute budget

test("levels climb with the window total", () => {
  assert.equal(levelFor(0, 0, B), "ok");
  assert.equal(levelFor(0, B * 0.59, B), "ok");
  assert.equal(levelFor(0, B * 0.6, B), "lean");
  assert.equal(levelFor(0, B * 0.8, B), "low");
  assert.equal(levelFor(0, B, B), "stop");
});

test("a heavy day steps down early even when the month is fine", () => {
  assert.equal(levelFor(B / 15, B / 15, B), "lean");
  assert.equal(levelFor(B / 8, B / 8, B), "low");
  assert.equal(levelFor(B / 4, B / 4, B), "stop");
  assert.equal(levelFor(B / 16, B / 16, B), "ok");
});

test("no budget means no limits", () => { assert.equal(levelFor(1e12, 1e12, 0), "ok"); });

test("budget from env, with a sane default", () => {
  assert.equal(budgetMs(undefined), DEFAULT_BUDGET_MIN * 60_000);
  assert.equal(budgetMs("abc"), DEFAULT_BUDGET_MIN * 60_000);
  assert.equal(budgetMs("-5"), DEFAULT_BUDGET_MIN * 60_000);
  assert.equal(budgetMs("200"), 200 * 60_000);
});

test("what each level turns away", () => {
  assert.equal(blocked("ok", "/api/imdb"), false);
  assert.equal(blocked("lean", "/api/imdb"), true);
  assert.equal(blocked("lean", "/api/glimpse/infos"), false);
  assert.equal(blocked("lean", "/library"), false);
  assert.equal(blocked("low", "/api/glimpse/infos"), true);
  assert.equal(blocked("low", "/api/franchise/many"), true);
  assert.equal(blocked("low", "/api/franchisee"), false);
  assert.equal(blocked("lean", "/api/usage"), false);
  assert.equal(blocked("low", "/api/usage"), true);
  assert.equal(blocked("low", "/api/search"), false);
  assert.equal(blocked("low", "/library"), false);
  assert.equal(blocked("stop", "/library"), true);
  assert.equal(blocked("stop", "/api/search"), true);
  assert.equal(blocked("stop", "/login"), false);
  assert.equal(blocked("stop", "/offline"), false);
});

test("stop never blocks marks (server actions) or the calendar feed", () => {
  assert.equal(blocked("stop", "/library", true), false);
  assert.equal(blocked("stop", "/watching", true), false);
  assert.equal(blocked("stop", "/cal/abc123.ics"), false);
  assert.equal(blocked("stop", "/calendar"), true);
  assert.equal(blocked("stop", "/library", false), true);
  assert.equal(blocked("low", "/api/glimpse/infos", true), true);
});

test("the window starts on the cycle day, else rolls", () => {
  const at = (s: string) => new Date(s + "T12:00:00Z");
  assert.equal(windowStart(at("2026-12-05"), null), null);
  assert.equal(windowStart(at("2026-12-05"), 29), "2026-11-29");
  assert.equal(windowStart(at("2026-12-29"), 29), "2026-12-29");
  assert.equal(windowStart(at("2026-12-30"), 29), "2026-12-29");
  assert.equal(windowStart(at("2026-01-03"), 12), "2025-12-12");
  assert.equal(windowStart(at("2026-03-01"), 1), "2026-03-01");
  assert.equal(cycleDay("12"), 12);
  assert.equal(cycleDay("0"), null);
  assert.equal(cycleDay("29"), null);
  assert.equal(cycleDay("x"), null);
  assert.equal(cycleDay(undefined), null);
});

test("level from the cookie string; anything unknown is ok", () => {
  assert.equal(levelFromCookie("a=1; tc_budget=low; b=2"), "low");
  assert.equal(levelFromCookie("tc_budget=stop"), "stop");
  assert.equal(levelFromCookie("xtc_budget=stop"), "ok");
  assert.equal(levelFromCookie("tc_budget=weird"), "ok");
  assert.equal(levelFromCookie(""), "ok");
  assert.equal(levelFromCookie(undefined), "ok");
  assert.equal(parseLevel(null), "ok");
  assert.ok(atLeast("low", "lean"));
  assert.ok(!atLeast("ok", "lean"));
});
