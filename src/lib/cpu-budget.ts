import { budgetMs, cycleDay, levelFor, LEVELS, windowStart, type Level } from "./cpu-level";

/**
 * Server-only CPU meter (see src/lib/cpu-level.ts). Every server instance counts the CPU its process used (process.cpuUsage, which also
 * covers start-up), and at most once a minute adds it to `cpu_usage` (migration 0014) with ONE call that answers today's total and the total
 * for Vercel's usage window (since the cycle day, CPU_BUDGET_CYCLE_DAY, or a rolling 30 days). Those totals give the level the proxy enforces. The state lives on globalThis so the proxy and the pages
 * share one meter when they run in the same process (no double counting).
 * Fails soft: no service key, no table or no answer means level "ok" (never block the app because the meter is broken).
 */
type Meter = { lastUs: number; pending: number; lastFlush: number; flushing: boolean; today: number; month: number; at: number };
const g = globalThis as { __tcCpuMeter?: Meter };
const meter = (): Meter => (g.__tcCpuMeter ??= { lastUs: 0, pending: 0, lastFlush: 0, flushing: false, today: 0, month: 0, at: 0 });

const FLUSH_MS = 60_000;          // at most one database call a minute per instance
const FLUSH_AT_MS = 5_000;        // sooner when 5 s of CPU are waiting (a busy instance)
const STALE_MS = 15 * 60_000;     // a level older than this is forgotten (treated as "ok")

/** True on a Vercel deployment (production or preview, both draw on the account allowance). */
export const onVercel = () => !!process.env.VERCEL;

const usNow = () => { const c = process.cpuUsage(); return c.user + c.system; };

/** Count the CPU used since the last call. Returns a promise when it is time to report it (hand it to `after()` / `waitUntil`), else null. */
export function cpuTick(): Promise<void> | null {
  // Only Vercel's CPU counts against the allowance: CI, local builds and smoke runs (which have the service key too) never report.
  if (!onVercel()) return null;
  const m = meter();
  const us = usNow();
  m.pending += Math.max(0, us - m.lastUs) / 1000;
  m.lastUs = us;
  if (m.flushing) return null;
  if (Date.now() - m.lastFlush < FLUSH_MS && m.pending < FLUSH_AT_MS) return null;
  return flush(m);
}

async function flush(m: Meter): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) { m.lastFlush = Date.now(); m.pending = 0; return; }
  const ms = Math.round(m.pending);
  m.flushing = true; m.pending = 0; m.lastFlush = Date.now();
  try {
    const r = await fetch(`${url}/rest/v1/rpc/cpu_usage_add`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_ms: ms, p_since: windowStart(new Date(), cycleDay(process.env.CPU_BUDGET_CYCLE_DAY)) }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) throw new Error(String(r.status));
    const rows = (await r.json()) as { today: number; month: number }[];
    const row = Array.isArray(rows) ? rows[0] : null;
    if (row) { m.today = Number(row.today) || 0; m.month = Number(row.month) || 0; m.at = Date.now(); }
  } catch {
    m.pending += ms; // keep it for the next try
  } finally {
    m.flushing = false;
  }
}

/** The level from the last known totals ("ok" when unknown or stale). */
export function cpuLevel(): Level {
  // Manual override (a Vercel environment variable, takes effect on the next deploy): CPU_BUDGET_FORCE=lean|low|stop, or "ok" to ignore the meter.
  const forced = process.env.CPU_BUDGET_FORCE;
  if (forced && (LEVELS as string[]).includes(forced)) return forced as Level;
  const m = meter();
  if (!m.at || Date.now() - m.at > STALE_MS) return "ok";
  return levelFor(m.today, m.month, budgetMs(process.env.CPU_BUDGET_MIN));
}

/** Last known totals, for the admin line on /setup. */
export function cpuTotals(): { today: number; month: number; budget: number; known: boolean; since: string | null } {
  const m = meter();
  return { today: m.today, month: m.month, budget: budgetMs(process.env.CPU_BUDGET_MIN), known: !!m.at, since: windowStart(new Date(), cycleDay(process.env.CPU_BUDGET_CYCLE_DAY)) };
}
