/**
 * Server CPU budget: pure rules (unit tested). Vercel Hobby pauses the WHOLE project once the account's monthly "Fluid Active CPU"
 * allowance (4 h) is used up (2026-11-29). Instead, Typecast measures its own CPU (src/lib/cpu-budget.ts) and switches extras off in steps
 * as its rolling 31-day total nears its own budget, so the core app keeps working and the project is never paused.
 * Read docs/features/cpu-budget.md before changing.
 */
export type Level = "ok" | "lean" | "low" | "stop";
export const LEVELS: Level[] = ["ok", "lean", "low", "stop"];

/** Typecast's own share of the account allowance, in minutes (the account's other projects use the rest). Override with CPU_BUDGET_MIN. */
export const DEFAULT_BUDGET_MIN = 150;

export function budgetMs(env: string | undefined): number {
  const n = Number(env);
  return (Number.isFinite(n) && n > 0 ? n : DEFAULT_BUDGET_MIN) * 60_000;
}

/**
 * How much to hold back, from the CPU used today and over the last 31 days (ms) against the budget (ms).
 * - lean: past 60% of the budget, or a heavy day (1/15 of it): background work stops (prefetching, IMDb badges).
 * - low: past 80%, or a very heavy day (1/8): decorative panels stop too (About panels, franchise rows, nudges).
 * - stop: the budget is spent, or a runaway day (1/4): every page shows a short "resting" note until the window rolls on.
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
const LOW_OFF = [...LEAN_OFF, "/api/glimpse", "/api/franchise", "/api/nudges", "/api/appearances"];
const under = (path: string, list: string[]) => list.some((p) => path === p || path.startsWith(p + "/"));

/** True when the proxy should turn this request away at this level. `/login`, `/offline` and static files always pass. */
export function blocked(level: Level, path: string): boolean {
  if (level === "ok") return false;
  if (path === "/login" || path === "/offline") return false;
  if (level === "stop") return true;
  return under(path, level === "low" ? LOW_OFF : LEAN_OFF);
}

/** The cookie the proxy sets so the browser knows the level (no request needed): background prefetching reads it. */
export const LEVEL_COOKIE = "tc_budget";
/** The level from a cookie header string (`document.cookie` in the browser). */
export const levelFromCookie = (cookie: string | null | undefined): Level => parseLevel(new RegExp(`(?:^|;\\s*)${LEVEL_COOKIE}=([^;]*)`).exec(cookie ?? "")?.[1]);

/** Per-user request ceiling per minute, per server instance: stops a runaway client loop long before it costs real CPU. */
export const RATE_PER_MIN = 240;
