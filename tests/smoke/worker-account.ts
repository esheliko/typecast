import { accountFor } from "./account-rules";

/**
 * Imported first by seed.ts and auth.ts, so it runs in every Playwright worker before a test file reads the smoke env. When global setup
 * made one temporary account per worker (SMOKE_WORKERS > 1, account.ts), this points SMOKE_EMAIL/SMOKE_PASSWORD/SMOKE_AUTH_FILE at this
 * worker's own account. Test files never run in parallel inside a file (no fullyParallel), so each file's tests still run in order on one account.
 * Without per-worker accounts (one worker, or the shared-account fallback) it changes nothing.
 */
const own = accountFor(process.env.SMOKE_ACCOUNTS, process.env.TEST_PARALLEL_INDEX);
if (own) {
  process.env.SMOKE_EMAIL = own.email;
  process.env.SMOKE_PASSWORD = own.password;
  if (own.authFile) process.env.SMOKE_AUTH_FILE = own.authFile;
  else delete process.env.SMOKE_AUTH_FILE;
}
