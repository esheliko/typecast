import { test } from "node:test";
import assert from "node:assert/strict";
import { HELD_COOKIE, HELD_MS, heldCookie, heldFor, heldValue, ownerTag, parseHeld, pickSalt, showing, type Held, type HeldList } from "../../src/lib/foryou-held";

const NOW = 1_800_000_000_000;
const list = (salt: number, t = NOW): HeldList => ({ salt, t, page: { items: [{ key: "movie:1", type: "movie", id: 1, title: "A" } as never], page: 1, more: true } });
const me = ownerTag("21131e27-0647-41b8-a280-c2db1c563a04");

test("parseHeld gives back only this user's fresh lists", () => {
  const raw = JSON.stringify({ owner: me, cur: list(5, NOW - HELD_MS), next: list(6) });
  const h = parseHeld(raw, me, NOW);
  assert.equal(h.cur, undefined);
  assert.equal(h.next?.salt, 6);
  assert.deepEqual(parseHeld(raw, "someoneelse", NOW), { owner: "someoneelse" });
  assert.deepEqual(parseHeld("{oops", me, NOW), { owner: me });
  assert.deepEqual(parseHeld(null, "", NOW), { owner: "" });
  assert.equal(parseHeld(JSON.stringify({ owner: me, next: { ...list(6), page: { items: [] } } }), me, NOW).next, undefined);
});

test("showing the prepared list uses it up", () => {
  const h: Held = { owner: me, cur: list(5), next: list(6) };
  assert.equal(heldFor(h, 6)?.salt, 6);
  assert.equal(heldFor(h, 7), undefined);
  const after = showing(h, list(6));
  assert.equal(after.cur?.salt, 6);
  assert.equal(after.next, undefined);
  assert.equal(showing(h, list(9)).next?.salt, 6);
});

test("pickSalt: the last 10 minutes win, then the prepared list, then a new shuffle", () => {
  const v = heldValue({ owner: me, cur: list(5), next: list(6) });
  assert.deepEqual(pickSalt(v, me, 5, 99), { salt: 5, held: true });
  assert.deepEqual(pickSalt(v, me, 8, 99), { salt: 8, held: false });
  assert.deepEqual(pickSalt(v, me, null, 99), { salt: 6, held: true });
  assert.deepEqual(pickSalt(heldValue({ owner: me, cur: list(5) }), me, null, 99), { salt: 99, held: false });
});

test("pickSalt ignores another user's or a broken cookie", () => {
  const v = heldValue({ owner: me, cur: list(5), next: list(6) });
  assert.deepEqual(pickSalt(v, "other", null, 99), { salt: 99, held: false });
  assert.deepEqual(pickSalt("x.1", me, null, 99), { salt: 99, held: false });
  assert.deepEqual(pickSalt(undefined, me, null, 99), { salt: 99, held: false });
  assert.deepEqual(pickSalt(`${me}.0.2000000000`, me, null, 99), { salt: 99, held: false });
});

test("heldCookie ends when the older list does", () => {
  const day = 24 * 3600;
  assert.equal(heldCookie({ owner: me, cur: list(5, NOW - day * 1000), next: list(6) }, NOW), `${HELD_COOKIE}=${me}.5.6; path=/; max-age=${6 * day}; samesite=lax`);
  assert.match(heldCookie({ owner: me }, NOW), /=; path=\/; max-age=0/);
});
