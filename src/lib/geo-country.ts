/** A best-guess country for someone who never chose one. Pure: the page passes the request headers. Read only, nothing is saved. */

/** `x-vercel-ip-country` when it is a 2-letter code, else the region of the first `Accept-Language` entry that has one ("he-IL,he;q=0.9" gives IL). `null` when neither says. */
export function guessCountry(ipCountry: string | null | undefined, acceptLanguage: string | null | undefined): string | null {
  const ip = ipCountry?.trim().toUpperCase();
  if (ip && /^[A-Z]{2}$/.test(ip) && ip !== "XX" && ip !== "T1") return ip;
  for (const part of (acceptLanguage ?? "").split(",")) {
    const m = /^\s*[a-z]{2,3}-([A-Za-z]{2})(?:[;\s-]|$)/.exec(part);
    if (m) return m[1].toUpperCase();
  }
  return null;
}

/** The profile has no saved choice when it still holds the database default (US) and no services were picked. */
export const looksUnchosen = (country: string, services: number[]): boolean => country === "US" && services.length === 0;
