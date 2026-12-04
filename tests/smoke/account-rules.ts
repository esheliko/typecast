/** Pure rules for the temporary smoke accounts (unit tested). No imports: used by the smoke setup and by tests/unit. */

/** Every temporary account looks exactly like this. Cleanup only ever touches addresses that match, never a real user. */
export const SMOKE_EMAIL_RE = /^smoke-[a-z0-9]{8,}@example\.com$/;
export const STALE_AFTER_MS = 2 * 60 * 60 * 1000;

export function smokeEmail(token: string) {
  const e = `smoke-${token.toLowerCase()}@example.com`;
  if (!SMOKE_EMAIL_RE.test(e)) throw new Error(`bad smoke token: ${token}`);
  return e;
}

export const isSmokeAccount = (email: string | null | undefined) => !!email && SMOKE_EMAIL_RE.test(email);

/** A leftover of a crashed run: a smoke account older than two hours (a live run never lasts that long: CI times out at 20 min). */
export function isStaleSmokeAccount(email: string | null | undefined, createdAt: string | null | undefined, now: number) {
  if (!isSmokeAccount(email) || !createdAt) return false;
  const t = Date.parse(createdAt);
  return Number.isFinite(t) && now - t > STALE_AFTER_MS;
}

/** How many workers the smoke run may use. More than one only when asked for (SMOKE_WORKERS) AND every worker can get its own temporary
 *  account (the service-role key is set): on the shared SMOKE_EMAIL account the run stays on one worker, because the tests write to it. */
export function smokeWorkers(requested: string | undefined, hasKey: boolean) {
  const n = Number(requested);
  return hasKey && Number.isInteger(n) && n > 1 ? Math.min(n, 4) : 1;
}

export type SmokeAccount = { email: string; password: string; userId: string; authFile?: string };

/** The account a worker signs in as when global setup made one per worker (SMOKE_ACCOUNTS, a JSON list): worker `parallelIndex` gets entry
 *  `parallelIndex` (a restarted worker keeps its index, so a retry stays on the same account). Null: no per-worker accounts, or not a worker
 *  (setup/teardown), so the run's single account applies. Throws rather than letting two workers share one account. */
export function accountFor(listJson: string | undefined, parallelIndex: string | undefined): SmokeAccount | null {
  if (!listJson || parallelIndex === undefined) return null;
  const list = JSON.parse(listJson) as SmokeAccount[];
  const i = Number(parallelIndex);
  const a = Number.isInteger(i) ? list[i] : undefined;
  if (!a) throw new Error(`Smoke: no temporary account for worker ${parallelIndex} (${list.length} made); workers never share one`);
  return a;
}
