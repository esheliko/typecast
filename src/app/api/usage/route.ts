import { type NextRequest } from "next/server";
import { parseSend } from "@/lib/usage";
import { usageFor } from "@/lib/usage-server";

export const dynamic = "force-dynamic";

/** The usage log's one write (docs/features/usage-log.md), sent by the browser when the app is left. The browser ignores the answer. */
export async function POST(req: NextRequest) {
  const { uid, mode } = await usageFor();
  if (!uid || mode === "off") return new Response(null, { status: 204 });
  const sent = parseSend(await req.text());
  if (!sent) return new Response(null, { status: 400 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (mode === "test") console.log(`[usage] test: ${sent.events.length} events`);
  if (mode === "test" || !url || !key) return new Response(null, { status: 204 });
  try {
    const r = await fetch(`${url}/rest/v1/rpc/usage_log_add`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        p_user: uid, p_visit: sent.visit, p_events: sent.events,
        p_device: req.headers.get("user-agent")?.slice(0, 200) ?? null, p_build: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) console.error("[usage] not stored:", r.status);
  } catch (e) { console.error("[usage] not stored:", (e as Error).name); }
  return new Response(null, { status: 204 });
}
