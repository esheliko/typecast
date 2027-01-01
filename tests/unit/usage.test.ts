import test from "node:test";
import assert from "node:assert/strict";
import { fit, linkId, LOOK_MS, MAX_BYTES, MAX_EVENTS, parseSend, requestEvent, scrollTrack, searchTrack, usageMode, type Results, type UsageEvent } from "../../src/lib/usage";

const res = (q: string, over: Partial<Results> = {}): Results => ({ q, ms: 300, list: [["Top result", "person/3051", "Toni Collette"], ["More titles", "title/movie/1", "Toni"]], ...over });
const track = () => { const out: UsageEvent[] = []; return { out, t: searchTrack("main", (e) => out.push(e)) }; };

test("a search passed while typing is not logged; the one that was looked at is, once", () => {
  const { out, t } = track();
  t.shown(res("toni"), 1000); t.typed("toni c", 1000 + LOOK_MS - 1);
  t.shown(res("toni c"), 3000); t.typed("toni co", 3000 + LOOK_MS);
  assert.deepEqual(out.map((e) => [e.q, e.end, (e.taps as unknown[]).length]), [["toni c", "changed", 0]]);
});

test("taps are collected on one search, with their place in the list", () => {
  const { out, t } = track();
  t.shown(res("toni collette"), 0);
  t.tap("person/3051", false, 200); t.tap("title/movie/1", false, 5000); t.tap("Mark Watched", true, 6000);
  t.typed("", 7000);
  assert.equal(out.length, 1);
  assert.equal(out[0].end, "cleared");
  assert.deepEqual(out[0].taps, [{ to: "person/3051", i: 0, ms: 200 }, { to: "title/movie/1", i: 1, ms: 5000 }, { to: "Mark Watched", i: -1, ms: 6000 }]);
});

test("a quick tap counts even when the results were up for a moment", () => {
  const { out, t } = track();
  t.shown(res("dune"), 0); t.tap("person/3051", false, 100); t.close(150);
  assert.equal(out.length, 1);
});

test("leaving the app writes the search once; only a later tap writes again", () => {
  const { out, t } = track();
  t.shown(res("dune"), 0);
  t.away(5000); t.away(9000);
  assert.equal(out.length, 1);
  assert.equal(out[0].end, "left");
  t.tap("person/3051", false, 10_000); t.typed("x", 11_000);
  assert.equal(out.length, 2);
  assert.equal(out[1].again, 1);
});

test("a slower section updates the list, not the time the results took", () => {
  const { out, t } = track();
  t.shown(res("a b", { ms: 400 }), 0);
  t.shown(res("a b", { ms: 9000, list: [["Who's that?", "person/9", "X"], ...res("").list] }), 1500);
  t.away(4000);
  assert.equal(out[0].ms, 400); assert.equal(out[0].n, 3);
});

test("requests: only slow or failed ones from this site, path only", () => {
  const o = "https://a.app", r = (name: string, duration: number, responseStatus = 200, initiatorType = "fetch") => requestEvent({ name, duration, responseStatus, initiatorType }, o);
  assert.equal(r(`${o}/api/search?q=secret`, 800), null);
  assert.deepEqual(r(`${o}/api/search?q=secret`, 3000.4), { e: "slow", p: "/api/search", ms: 3000, s: 200 });
  assert.deepEqual(r(`${o}/library?_rsc=x`, 10, 500), { e: "fail", p: "/library (page)", ms: 10, s: 500 });
  assert.equal(r("https://a.app.evil.com/x", 9000), null);
  assert.equal(r("https://image.tmdb.org/x.jpg", 9000, 200, "img"), null);
  assert.deepEqual(r(`${o}/api/x`, 4000, 0), { e: "slow", p: "/api/x", ms: 4000 });
});

test("one send stays under the size limits and keeps the newest", () => {
  const ev = (t: number, pad = "") => ({ t, e: "x", pad });
  assert.equal(fit(Array.from({ length: 300 }, (_, i) => ev(i))).length, MAX_EVENTS);
  const big = fit(Array.from({ length: 150 }, (_, i) => ev(i, "א".repeat(1000))));
  assert.ok(new TextEncoder().encode(JSON.stringify(big)).length <= MAX_BYTES);
  assert.equal(big.at(-1)!.t, 149);
});

test("the server takes only a well-formed send, cut to size", () => {
  assert.equal(parseSend("nope"), null);
  assert.equal(parseSend("null"), null);
  assert.equal(parseSend(JSON.stringify({ visit: "abcd1234", events: [] })), null);
  assert.equal(parseSend(JSON.stringify({ visit: "../x", events: [{ t: 1, e: "a" }] })), null);
  assert.equal(parseSend("x".repeat(100_000)), null);
  const ok = parseSend(JSON.stringify({ visit: "abcd1234", events: [{ t: 1, e: "search", q: "a".repeat(900) + "\u0000", shown: [["s", "to", "name"]] }, 5, { e: "no time" }] }))!;
  assert.equal(ok.events.length, 1);
  assert.equal((ok.events[0].q as string).length, 300);
  assert.deepEqual(ok.events[0].shown, [["s", "to", "name"]]);
});

test("everyone is logged, unless switched off or in a smoke run", () => {
  assert.equal(usageMode(undefined), "on");
  assert.equal(usageMode(""), "on");
  assert.equal(usageMode("off"), "off");
  assert.equal(usageMode("test"), "test");
});

test("link ids", () => { assert.equal(linkId("/title/movie/603?s=1#x"), "title/movie/603"); });

test("scrolling: long or back-and-forth before a tap is logged, short or the app's own is not", () => {
  const out: UsageEvent[] = [], t = scrollTrack((e) => out.push(e)), el = {};
  const go = (ys: number[], user = true) => ys.forEach((y, i) => t.move(el, y * 800, 800, user, 1000 + i * 100));
  go([0, 1, 2]); t.stop("/", "link");                       // two screens: normal
  go([2, 9], false); t.stop("/", "link");                   // the app jumped
  assert.equal(out.length, 0);
  go([9, 10, 11, 12.5]); t.stop("/library", "link");
  assert.deepEqual(out[0], { t: 1100, e: "scroll", p: "/library", n: 3.5, turns: 0, ms: 200, to: "link" });
  go([12.5, 13, 12.9, 13.2, 12.5, 13.2]); t.stop("/x", "left"); // a small wobble is no turn, the two real ones are
  assert.deepEqual([out[1].turns, out[1].to], [2, "left"]);
  t.stop("/x", "left"); assert.equal(out.length, 2);
});
