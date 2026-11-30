// One-off (UX simulation, owner-approved): creates or resets ONE dedicated test account. Only the bcrypt hash of its password is in the
// repo; the password itself stays with the session that made it. Refuses any other address. Removed before the branch is merged.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
const EMAIL = "uxsim-typecast@example.org";
const hash = readFileSync(new URL("./password.bcrypt", import.meta.url), "utf8").trim();
const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim().replace(/^["']|["']$/g, "");
const a = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
let found = null;
for (let page = 1; page < 50 && !found; page++) {
  const { data, error } = await a.auth.admin.listUsers({ page, perPage: 200 });
  if (error) throw error;
  found = data.users.find((u) => u.email === EMAIL) ?? null;
  if (data.users.length < 200) break;
}
if (found) {
  const { error } = await a.auth.admin.updateUserById(found.id, { password_hash: hash, email_confirm: true });
  if (error) throw error;
  console.log("reset existing test account");
} else {
  const { error } = await a.auth.admin.createUser({ email: EMAIL, password_hash: hash, email_confirm: true });
  if (error) throw error;
  console.log("created test account");
}
