import { cache } from "react";
import { isAdminEmail } from "./admin-email";
import { supabaseServer } from "./supabase/server";
import { usageMode } from "./usage";

/** Who is signed in and whether their use is logged (docs/features/usage-log.md). Read from the signed token, no round trip. */
export const usageFor = cache(async () => {
  const { data } = await (await supabaseServer()).auth.getClaims();
  const uid = (data?.claims?.sub as string | undefined) ?? null;
  return { uid, mode: uid ? usageMode(process.env.USAGE_LOG, isAdminEmail(data?.claims?.email as string | undefined)) : ("off" as const) };
});
