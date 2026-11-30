/**
 * What a typed search contains besides the title words: a trailing year ("dune 2021"), an episode code ("succession s03e09",
 * "game of thrones 8x6", "friends season 3 episode 4") and Hebrew letters. Pure: used by `/api/search` (TMDB year filter, language)
 * and by the search box (ranking, deep link into the episode).
 */
export interface ParsedQuery {
  /** The title words left once the year / episode code is cut off (the whole text when there is none). */
  text: string;
  year?: number;
  ep?: { s: number; e: number };
  /** The text has Hebrew letters: search TMDB in Hebrew. */
  hebrew: boolean;
}

export const hasHebrew = (s: string) => /[֐-׿]/.test(s);

const EP_CODES = [
  /(?:^|\s)s(\d{1,2})\s?e(\d{1,3})(?=\s|$)/i,
  /(?:^|\s)(\d{1,2})x(\d{1,3})(?=\s|$)/i,
  /(?:^|\s)season\s*(\d{1,2})[\s,]*(?:episode|ep)\s*(\d{1,3})(?=\s|$)/i,
];
const YEAR = /(?:^|\s)\(?((?:19|20)\d{2})\)?$/;

/** `thisYear` is injectable for tests; a year later than next year is a title ("Blade Runner 2049"), not a release year. */
export function parseQuery(raw: string, thisYear = new Date().getFullYear()): ParsedQuery {
  let text = raw.trim().replace(/\s+/g, " ");
  const out: ParsedQuery = { text, hebrew: hasHebrew(text) };
  for (const re of EP_CODES) {
    const m = re.exec(text);
    if (!m) continue;
    const s = Number(m[1]), e = Number(m[2]);
    const rest = text.replace(re, " ").trim().replace(/\s+/g, " ");
    if (s > 0 && e > 0 && rest.length >= 2) { out.ep = { s, e }; text = rest; }
    break;
  }
  const y = YEAR.exec(text);
  if (y) {
    const year = Number(y[1]);
    const rest = text.slice(0, y.index).trim();
    if (year <= thisYear + 1 && rest.length >= 2) { out.year = year; text = rest; }
  }
  out.text = text;
  return out;
}
