// Exit 0 when SUPABASE_SERVICE_ROLE_KEY can use the admin API (it can make temporary smoke accounts), else 1. Prints nothing secret.
// CI runs `core` on two workers (one temporary account each) only after this passes; otherwise one worker, and global setup keeps its
// shared-account fallback for a bad key exactly as before (tests/smoke/global-setup.ts).
import { createClient } from "@supabase/supabase-js";

const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim().replace(/^["']|["']$/g, ""); // same clean-up as account.ts
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!key || !url) process.exit(1);
try {
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1 });
  if (error) { console.log(`service key check failed: ${error.message}`); process.exit(1); }
} catch (e) {
  console.log(`service key check failed: ${e.message}`);
  process.exit(1);
}
