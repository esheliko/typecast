/**
 * The For you shuffle (`salt`) is kept in a cookie for 10 minutes, so a refresh or reopening the app shortly after shows the same picks,
 * served at once from the ranking the server already holds, instead of re-ranking the whole library (2-4 s on a big library).
 * After 10 minutes the next visit draws a new salt and the picks reshuffle as before.
 */
export const FY_COOKIE = "tc_fy";
export const FY_KEEP_S = 600;

/** The kept salt from the cookie value, or null when there is none or it is malformed. */
export function keptSalt(v: string | undefined | null): number | null {
  if (!v || !/^\d{1,10}$/.test(v)) return null;
  const n = Number(v);
  return n > 0 && n <= 1e9 ? n : null;
}

/** The cookie string that keeps this salt for FY_KEEP_S seconds (set from the browser). */
export const saltCookie = (salt: number) => `${FY_COOKIE}=${salt}; path=/; max-age=${FY_KEEP_S}; samesite=lax`;
