import sharp from "sharp";
import { unstable_cache } from "next/cache";
import { dHash, hashUrl, pickThenUrl, rankThenImages, type ThenWho } from "./then-photo";
import { img } from "./img";
import { searchImages } from "./image-search";
import { getFandomEpisodeGallery } from "./fandom";
import { galleryFor } from "./wiki-cast";
import { tmdb } from "./tmdb";

// CPU (docs/features/cpu-budget.md): decoding pictures was the costliest part of a Then lookup. So each picture is hashed from its
// smallest copy (`hashUrl`), at most once per server instance (`cache`) and once per 30 days across instances (Next's data cache,
// `stored`, successes only: a failed read is tried again next time), and a picture that says it is too big is never downloaded.
const MAX_BYTES = 3_000_000;
const cache = new Map<string, Promise<string | null>>();

async function readHash(url: string): Promise<string | null> {
  try {
    if (!/^https:\/\//i.test(url)) return null;
    const r = await fetch(url, { signal: AbortSignal.timeout(5000), headers: { Accept: "image/*" } });
    if (!r.ok || !/^image\//i.test(r.headers.get("content-type") ?? "")) return null;
    if (Number(r.headers.get("content-length") ?? 0) > MAX_BYTES) { r.body?.cancel().catch(() => {}); return null; }
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > MAX_BYTES) return null;
    const px = await sharp(buf, { failOn: "none", limitInputPixels: 25_000_000 }).resize(9, 8, { fit: "fill" }).greyscale().raw().toBuffer();
    return px.length >= 72 ? dHash(Array.from(px.subarray(0, 72))) : null;
  } catch { return null; }
}

const NO_HASH = "then: no hash";
const storedHash = unstable_cache(async (url: string): Promise<string> => {
  const h = await readHash(url);
  if (!h) throw new Error(NO_HASH); // never store a miss
  return h;
}, ["then-hash-v1"], { revalidate: 30 * 86400 });

async function stored(url: string): Promise<string | null> {
  try { return await storedHash(url); }
  catch (e) { return String((e as Error)?.message) === NO_HASH ? null : /incrementalCache missing|Invariant/.test(String(e)) ? readHash(url) : null; }
}

/** Difference hash of the picture at `url`, read on the server (no CORS limits). null when it cannot be fetched or decoded in time. */
function hashOf(url: string): Promise<string | null> {
  const u = hashUrl(url);
  let p = cache.get(u);
  if (!p) {
    p = stored(u);
    cache.set(u, p);
    if (cache.size > 300) cache.delete(cache.keys().next().value!);
  }
  return p;
}

/**
 * The "Then" photo for one face: from the role search, the best-ranked picture that looks like the role (not a headshot) and is not the Now (profile) photo,
 * compared by address and by look, with the pixels read here. A candidate that cannot be read is skipped, so Now and Then are never the same picture.
 */
export interface ThenEp { tv: number; imdb: string | null; s: number; e: number }

/** The still of this actor from the show's Fandom gallery page for the episode being watched ("Actor as Character" captions), when the wiki has one. */
async function galleryThen(ep: ThenEp, profilePath: string | null, who: ThenWho): Promise<string | null> {
  try {
    const season = await tmdb(`/tv/${ep.tv}/season/${ep.s}`, {}, 6 * 3600);
    const name = String(((season.episodes ?? []) as { episode_number: number; name?: string }[]).find((x) => x.episode_number === ep.e)?.name ?? "");
    const pics = galleryFor(await getFandomEpisodeGallery(ep.imdb, who.title ?? "", ep.s, name), who.actor, who.char);
    return await pickThenUrl(pics.map((p) => p.url), profilePath ? img(profilePath, "w185") : null, hashOf, 3, false);
  } catch { return null; }
}

async function findThen(q: string, profilePath: string | null, who: ThenWho, ep?: ThenEp | null, pid?: number): Promise<{ configured: boolean; url: string | null }> {
  // The episode's own gallery first: a still captioned with this actor in this very episode (the web search can only guess, and returned the show's key art for many faces).
  if (ep) { const g = await galleryThen(ep, profilePath, who); if (g) return { configured: true, url: g }; }
  const r = await searchImages(q, { pid, role: true });
  if (!r.configured) return { configured: false, url: null };
  if (r.error) throw new Error(r.error);
  const ranked = rankThenImages(r.images.map((i) => ({ thumb: i.thumb, page: i.page, title: i.title, w: i.w, h: i.h })), who);
  const url = await pickThenUrl(ranked.map((i) => i.thumb), profilePath ? img(profilePath, "w185") : null, hashOf, 6, true);
  return { configured: true, url };
}

type ThenRes = { configured: boolean; url: string | null };
/** The answer for one face, kept 7 days across instances (Next's data cache): the same face asked again costs no search and no decoding. */
/** "No image search configured" is never stored, so adding a key takes effect at once. */
const UNCONFIGURED = "then: no image search configured";
const storedThen = unstable_cache(async (...a: Parameters<typeof findThen>): Promise<ThenRes> => {
  const r = await findThen(...a);
  if (!r.configured) throw new Error(UNCONFIGURED);
  return r;
}, ["then-pick-v1"], { revalidate: 7 * 86400 });

export async function chooseThen(q: string, profilePath: string | null, who: ThenWho, ep?: ThenEp | null, pid?: number): Promise<ThenRes> {
  try { return await storedThen(q, profilePath, who, ep ?? null, pid); }
  catch (e) {
    if (String((e as Error)?.message) === UNCONFIGURED) return { configured: false, url: null };
    if (/incrementalCache missing|Invariant/.test(String(e))) return findThen(q, profilePath, who, ep, pid);
    throw e;
  }
}
