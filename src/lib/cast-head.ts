/** What a cast block shows at once, and what waits behind "Show N more". */

/** A tail this short is shown in full: a button that reveals a handful of rows is not worth its tap, and the DOM saving is in the long tails. */
export const TAIL_INLINE = 6;

/**
 * The visible head of a cast block: everyone you know from your library (`hits`) first, in billing order among themselves, then the rest in billing order
 * up to `n` rows (more when you know more than `n` people: they are never hidden). While the library is still loading (`n` = 0) nothing is reordered or cut.
 */
export function castHead<T extends { hits: unknown[] }>(list: T[], n: number): { head: T[]; tail: T[] } {
  if (!n) return { head: list, tail: [] };
  const known = list.filter((c) => c.hits.length > 0), other = list.filter((c) => c.hits.length === 0);
  const ordered = [...known, ...other];
  const cut = Math.max(n, known.length);
  return ordered.length - cut <= TAIL_INLINE ? { head: ordered, tail: [] } : { head: ordered.slice(0, cut), tail: ordered.slice(cut) };
}
