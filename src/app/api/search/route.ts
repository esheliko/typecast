import { NextResponse, type NextRequest } from "next/server";
import { search, searchCollections, tmdb } from "@/lib/tmdb";
import { fuzzyQueries, pickFuzzy } from "@/lib/fuzzy";
import { apiError } from "@/lib/errors";
import { layoutSearch, norm } from "@/lib/search-intent";
import { suggestSpelling } from "@/lib/spell";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q")?.trim() ?? "").slice(0, 100);
  const k = req.nextUrl.searchParams.get("kind");
  const kind = k === "person" || k === "title" ? k : "all";
  if (q.length < 2) return NextResponse.json({ hits: [] });
  const headers = { "Cache-Control": "private, max-age=300, stale-while-revalidate=3600" };
  try {
    const [hits, collections] = await Promise.all([search(q, kind), kind === "all" && req.nextUrl.searchParams.get("sides") !== "1" ? searchCollections(q).catch(() => []) : Promise.resolve([])]);
    // Only when nothing matches well: ask for a spelling fix, and use it only if it gives a clear answer. `exact=1` is "search for what I typed".
    if (kind === "all" && q.length >= 3 && req.nextUrl.searchParams.get("exact") !== "1" && layoutSearch(q, hits).intent === "unclear") {
      // Wikipedia first (one cached call); when it has no answer, one or two cheap TMDB queries (shortened / de-doubled) ranked by edit distance.
      const fix = (await suggestSpelling(q)) ?? (await fuzzyFix(q));
      if (fix && norm(fix) !== norm(q)) {
        const alt = await search(fix).catch(() => []);
        if (alt.length && layoutSearch(fix, alt).intent !== "unclear") return NextResponse.json({ hits: alt, didYouMean: fix }, { headers });
      }
    }
    return NextResponse.json({ hits, collections }, { headers });
  } catch (e) { const r = apiError(e, "api/search"); return NextResponse.json(r.body, { status: r.status }); }
}

/** Closest real title name to a query TMDB found nothing for; `null` when none is within 2 edits. */
async function fuzzyFix(q: string): Promise<string | null> {
  try {
    const sets = await Promise.all(fuzzyQueries(q).map((v) => tmdb("/search/multi", { query: v, include_adult: "false" }, 6 * 3600).then((d) => d.results ?? []).catch(() => [])));
    const cands = (sets.flat() as { media_type?: string; title?: string; name?: string; popularity?: number }[])
      .filter((r) => r.media_type === "movie" || r.media_type === "tv").map((r) => ({ name: (r.title ?? r.name) as string, pop: r.popularity }));
    return pickFuzzy(q, cands);
  } catch { return null; }
}
