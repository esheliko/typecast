import { getLibrary, getLibraryItem } from "./library";
import { NONE, spoilerLine, unknownLine, type LineContext, type SpoilerLine } from "./spoiler-line";

/**
 * Server side of the spoiler line: reads the title's row from the library (the one cached `getLibrary()` read per request) and asks the pure
 * `spoilerLine`. If the library cannot be read a series is held back (`unknownLine`: series-only, Show still works) rather than told in
 * full: a database blip must neither take a page down nor spoil a series being watched.
 */
export async function lineForMany(keys: string[], ctx: LineContext = {}): Promise<Record<string, SpoilerLine>> {
  const out: Record<string, SpoilerLine> = {};
  const tv = [...new Set(keys)].filter((k) => k.startsWith("tv:"));
  // One series: that single row is read, not the whole library.
  const lib = tv.length === 1 ? await getLibraryItem(tv[0]).then((l) => (l ? [l] : []), () => null) : tv.length ? await getLibrary().catch(() => null) : null;
  const by = new Map((lib ?? []).map((l) => [l.key, l]));
  for (const k of keys) out[k] = lib ? spoilerLine(k, by.get(k) && { status: by.get(k)!.status, progress: by.get(k)!.progress }, ctx) : unknownLine(k, ctx);
  return out;
}

export async function lineFor(key: string, ctx: LineContext = {}): Promise<SpoilerLine> {
  return (await lineForMany([key], ctx))[key] ?? NONE;
}
