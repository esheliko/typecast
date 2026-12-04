import { deleteSmokeAccount } from "./account";
import type { SmokeAccount } from "./account-rules";
import { clearLogin } from "./auth";
import { configured, deleteRows, smokeClient, SCRATCH, SEED } from "./seed";

/** Deletes the run's temporary account(s) (rows cascade). On the shared-account fallback it removes only the rows the setup seeded and the scratch titles. */
export default async function teardown() {
  if (!configured()) return;
  if (process.env.SMOKE_ACCOUNTS) { // one per worker (global-setup.ts)
    const all = JSON.parse(process.env.SMOKE_ACCOUNTS) as SmokeAccount[];
    for (const a of all) clearLogin(a.userId);
    const res = await Promise.allSettled(all.map((a) => deleteSmokeAccount(a.userId)));
    const bad = res.find((r) => r.status === "rejected");
    if (bad) throw (bad as PromiseRejectedResult).reason;
    return;
  }
  const tempId = process.env.SMOKE_USER_ID;
  if (tempId) {
    clearLogin(tempId);
    await deleteSmokeAccount(tempId);
    return;
  }
  if (process.env.SMOKE_SKIP_SETUP) return; // fallback mode: only the core run cleans up
  const { sb, userId } = await smokeClient();
  clearLogin(userId);
  await deleteRows(sb, userId, SEED);
  await deleteRows(sb, userId, SCRATCH);
}
