/**
 * Questions with the same answer, asked at the same time, share one lookup. Next's data cache only helps once an answer is stored: ten cast rows opening on a title
 * nobody had looked at asked Wikidata and Wikipedia the same thing up to twenty times over, and each read the whole article again. An answer is also kept in
 * memory for a short while (`holdMs`), so a big article is not read from the cache and parsed per row. A failed lookup is never kept. Server only; pure (unit tested).
 */
export function shareCalls<A extends unknown[], R>(fn: (...a: A) => Promise<R>, o: { holdMs?: number; max?: number; now?: () => number } = {}): (...a: A) => Promise<R> {
  const hold = o.holdMs ?? 60_000, max = o.max ?? 30, now = o.now ?? Date.now;
  const held = new Map<string, { p: Promise<R>; until: number }>();
  return (...a) => {
    const k = JSON.stringify(a), hit = held.get(k);
    if (hit && now() < hit.until) return hit.p;
    const e = { p: fn(...a), until: Infinity };
    held.delete(k); held.set(k, e);
    if (held.size > max) held.delete(held.keys().next().value!);
    e.p.then(() => { e.until = now() + hold; }, () => { if (held.get(k) === e) held.delete(k); });
    return e.p;
  };
}
