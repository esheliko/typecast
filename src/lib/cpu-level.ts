/**
 * Server CPU budget: pure rules (unit tested). Vercel Hobby pauses the WHOLE project once the account's monthly "Fluid Active CPU"
 * allowance (4 h) is used up (2026-11-29). Instead, Typecast measures its own CPU (src/lib/cpu-budget.ts) and switches extras off in steps
 * as its total for Vercel's usage window (the billing cycle, see `windowStart`) nears its own budget, so the core app keeps working and the project is never paused.
 * Read docs/features/cpu-budget.md before changing.
 */
export type Level = "ok" | "lean" | "low" | "stop";
export const LEVELS: Level[] = ["ok", "lean", "low", "stop"];

/**
 * Typecast's own share of the account allowance, in minutes (the account's other projects use the rest). Override with CPU_BUDGET_MIN.
 * 60, not 150 (2026-12-12): Vercel's rolling 30-day count still held ~3 h from before this meter existed (2026-11-12..28), so the account
 * had only ~1 h left while the meter showed ~14 min. 60 makes the per-day guards strict (lean 4 min, low 7.5, stop 15 in a day) while
 * those old days roll out. Raise it back to 150 from 2026-12-29 (the last heavy day, 11-28, leaves Vercel's window then).
 */
export const DEFAULT_BUDGET_MIN = 60;

export function budgetMs(env: string | undefined): number {
  const n = Number(env);
  return (Number.isFinite(n) && n > 0 ? n : DEFAULT_BUDGET_MIN) * 60_000;
}

/**
 * The day Vercel's usage cycle starts, 1-28 (UTC): Hobby usage resets on that day each month, so the meter must reset with it
 * (a rolling window kept the app held back for days after Vercel had already reset). Set it with CPU_BUDGET_CYCLE_DAY (the start date
 * of the period on the Vercel Usage page). Unset or invalid: null, and the meter counts a rolling 30 days instead.
 */
export const DEFAULT_CYCLE_DAY: number | null = null;

export function cycleDay(env: string | undefined): number | null {
  const n = Number(env);
  return env && Number.isInteger(n) && n >= 1 && n <= 28 ? n : DEFAULT_CYCLE_DAY;
}

/** First day (YYYY-MM-DD, UTC) of the usage window that holds `now`: the latest cycle-start day on or before it. null for a rolling window. */
export function windowStart(now: Date, day: number | null): string | null {
  if (!day) return null;
  let y = now.getUTCFullYear(), m = now.getUTCMonth();
  if (now.getUTCDate() < day) { m -= 1; if (m < 0) { m = 11; y -= 1; } }
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Days in a rolling window when no cycle day is set (Vercel's own rolling count is 30 days). */
export const ROLLING_DAYS = 30;

/**
 * How much to hold back, from the CPU used today and over the usage window (ms) against the budget (ms).
 * - lean: past 60% of the budget, or a heavy day (1/15 of it): background work stops (prefetching, IMDb badges).
 * - low: past 80%, or a very heavy day (1/8): decorative panels stop too (About panels, franchise rows, nudges).
 * - stop: the budget is spent, or a runaway day (1/4): every page shows a short "resting" note until the window resets
 *   (or, for a runaway day, until tomorrow). Marks and the calendar feed still work (see `blocked`).
 */
export function levelFor(today: number, month: number, budget: number): Level {
  if (!(budget > 0)) return "ok";
  if (month >= budget || today >= budget / 4) return "stop";
  if (month >= budget * 0.8 || today >= budget / 8) return "low";
  if (month >= budget * 0.6 || today >= budget / 15) return "lean";
  return "ok";
}

export const atLeast = (l: Level, min: Level) => LEVELS.indexOf(l) >= LEVELS.indexOf(min);
export const parseLevel = (v: string | null | undefined): Level => (LEVELS as string[]).includes(v ?? "") ? (v as Level) : "ok";

/** API paths answered "429, resting" at this level (the screens that call them already fail soft and render nothing). */
const LEAN_OFF = ["/api/imdb"];
const LOW_OFF = [...LEAN_OFF, "/api/glimpse", "/api/franchise", "/api/nudges", "/api/appearances", "/api/usage"];
const under = (path: string, list: string[]) => list.some((p) => path === p || path.startsWith(p + "/"));

/**
 * True when the proxy should turn this request away at this level. `/login`, `/offline` and static files always pass.
 * At "stop" the core never stops: a server action (`action`, the `Next-Action` header: marks, ratings, progress, each one small database
 * write) and the calendar feed (`/cal/...`, polled by calendar apps that would otherwise drop every event) still pass.
 */
export function blocked(level: Level, path: string, action = false): boolean {
  if (level === "ok") return false;
  if (path === "/login" || path === "/offline") return false;
  if (level === "stop") return !action && !under(path, ["/cal"]);
  return under(path, level === "low" ? LOW_OFF : LEAN_OFF);
}

/** The cookie the proxy sets so the browser knows the level (no request needed): background prefetching reads it. */
export const LEVEL_COOKIE = "tc_budget";
/** The level from a cookie header string (`document.cookie` in the browser). */
export const levelFromCookie = (cookie: string | null | undefined): Level => parseLevel(new RegExp(`(?:^|;\\s*)${LEVEL_COOKIE}=([^;]*)`).exec(cookie ?? "")?.[1]);

/** Per-user request ceiling per minute, per server instance: stops a runaway client loop long before it costs real CPU. */
export const RATE_PER_MIN = 600;
