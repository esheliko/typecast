/** Typo-tolerant title picking for a query TMDB cannot find ("intersteller"). Pure; the API route supplies the candidates. */
import { norm } from "@/lib/search-intent";

/** Edit distance (insert, delete, replace, swap of neighbours), giving up above `max` (returns max + 1). */
export function editDistance(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      if (v < low) low = v;
    }
    if (low > max) return max + 1;
    prev2 = prev; prev = cur;
  }
  return Math.min(prev[b.length], max + 1);
}

/** Cheap extra queries to ask TMDB when the typed one finds nothing: doubled letters collapsed, and a shortened last word. At most two. */
export function fuzzyQueries(q: string): string[] {
  const n = norm(q);
  if (n.length < 5) return [];
  const out: string[] = [];
  const undoubled = n.replace(/(.)\1+/g, "$1");
  if (undoubled !== n) out.push(undoubled);
  const words = n.split(" ");
  const cutOf = (w: string) => w.slice(0, Math.max(4, Math.ceil(w.length * 0.6)));
  out.push([...words.slice(0, -1), cutOf(words[words.length - 1])].join(" "));
  // The longest other word shortened too ("breakin bad" asks "break bad"): a typo is as often in the first word as in the last.
  if (words.length > 1) {
    let li = -1;
    words.slice(0, -1).forEach((w, i) => { if (w.length >= 5 && (li < 0 || w.length > words[li].length)) li = i; });
    if (li >= 0) out.push(words.map((w, i) => (i === li ? cutOf(w) : w)).join(" "));
  }
  return [...new Set(out)].filter((v) => v !== n).slice(0, 3);
}

/** Two spelling suggestions asked at the same time (Wikipedia's and the TMDB-candidate one): the first one within one edit of what was typed wins, else, once both are in, the closer one. `null` when neither answered. */
export function bestFix(q: string, ...asks: Promise<string | null>[]): Promise<string | null> {
  const n = norm(q);
  return new Promise((resolve) => {
    let pending = asks.length;
    let best: { v: string; d: number } | null = null;
    if (!pending) resolve(null);
    for (const ask of asks) {
      ask.catch(() => null).then((v) => {
        pending--;
        if (v) {
          const d = editDistance(n, norm(v), 6);
          if (!best || d < best.d) best = { v, d };
          if (d <= 1) resolve(v);
        }
        if (!pending) resolve(best ? (best as { v: string }).v : null);
      });
    }
  });
}

export interface Candidate { name: string; pop?: number }

/** The candidate name closest to the typed query: at most 2 edits (1 for short queries), the more popular wins a tie. `null` when nothing is close. */
export function pickFuzzy(q: string, cands: Candidate[]): string | null {
  const n = norm(q);
  const max = n.length >= 8 ? 2 : 1;
  let best: { name: string; d: number; pop: number } | null = null;
  for (const c of cands) {
    const cn = norm(c.name);
    if (!cn || cn === n) continue;
    const d = editDistance(n, cn, max);
    if (d > max) continue;
    const pop = c.pop ?? 0;
    if (!best || d < best.d || (d === best.d && pop > best.pop)) best = { name: c.name, d, pop };
  }
  return best?.name ?? null;
}
