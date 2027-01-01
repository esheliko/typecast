/**
 * What the person sees right now (browser only, for the usage log): is a grey placeholder (`.sk-b`, `.sk`) on the screen, and is a picture on it still coming?
 * Only what is really in view counts: not further down, not behind a popup.
 */
export function screenState(): { loading: boolean; pictures: boolean } {
  const seen = (el: Element) => {
    const r = el.getBoundingClientRect();
    const x = (Math.max(r.left, 0) + Math.min(r.right, innerWidth)) / 2, y = (Math.max(r.top, 0) + Math.min(r.bottom, innerHeight)) / 2;
    if (!r.width || !r.height || r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight) return false;
    const popup = [...document.querySelectorAll(".modal")].pop();
    return !popup || popup.contains(el) || !popup.contains(document.elementFromPoint(x, y));
  };
  return {
    loading: [...document.querySelectorAll(".sk-b, .sk")].some(seen),
    pictures: [...document.images].some((i) => !i.complete && seen(i)),
  };
}
