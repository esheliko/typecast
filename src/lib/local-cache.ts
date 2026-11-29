/**
 * A small persistent cache in the browser (localStorage) for answers that change slowly: IMDb scores, franchise groups.
 * Each answer kept here is one server call (and its CPU) saved on every later app open (2026-11-29, Vercel CPU limit).
 * Never throws: private windows, full storage or no storage simply mean no cache. Do not keep spoiler-scoped or per-mark answers here.
 */
const PREFIX = "tc.c.";
const MAX_PER_NS = 400;

type Entry<T> = { t: number; v: T };
const store = (): Storage | null => { try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; } };

/** The value kept for `key` in namespace `ns` when it is younger than `maxAgeMs`; `undefined` when absent or stale. */
export function localGet<T>(ns: string, key: string, maxAgeMs: number, now = Date.now()): T | undefined {
  const s = store(); if (!s) return undefined;
  try {
    const raw = s.getItem(PREFIX + ns + "." + key); if (!raw) return undefined;
    const e = JSON.parse(raw) as Entry<T>;
    return e && typeof e.t === "number" && now - e.t < maxAgeMs ? e.v : undefined;
  } catch { return undefined; }
}

export function localSet<T>(ns: string, key: string, v: T, now = Date.now()): void {
  const s = store(); if (!s) return;
  const k = PREFIX + ns + "." + key, body = JSON.stringify({ t: now, v } satisfies Entry<T>);
  try { s.setItem(k, body); }
  catch { prune(s, ns, 0); try { s.setItem(k, body); } catch { /* storage full of other things: no cache */ } }
  if (Math.random() < 0.03) prune(s, ns, MAX_PER_NS);
}

/** Keep at most `keep` entries of `ns`, newest first. */
function prune(s: Storage, ns: string, keep: number) {
  try {
    const p = PREFIX + ns + ".", all: { k: string; t: number }[] = [];
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i); if (!k?.startsWith(p)) continue;
      let t = 0; try { t = (JSON.parse(s.getItem(k) ?? "{}") as Entry<unknown>).t ?? 0; } catch { /* broken entry: drop it */ }
      all.push({ k, t });
    }
    all.sort((a, b) => b.t - a.t).slice(keep).forEach(({ k }) => s.removeItem(k));
  } catch { /* ignore */ }
}
