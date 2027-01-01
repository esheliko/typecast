/**
 * What a remembered scroll position belongs to (ScrollKeeper): the page and the list shown on it, not the page alone. Browse and Library keep the
 * list in the query, and a position from Top rated means nothing in For you. "/" opens For you, so both spellings of it are one place.
 */
export function scrollKey(pathname: string, search: string): string {
  const q = new URLSearchParams(search);
  if (pathname === "/" && q.get("list") === "foryou") q.delete("list");
  q.sort();
  const s = q.toString();
  return s ? `${pathname}?${s}` : pathname;
}
