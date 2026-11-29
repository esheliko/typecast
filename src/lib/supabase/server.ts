import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { after } from "next/server";
import { cpuTick } from "@/lib/cpu-budget";

export function supabaseConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export async function supabaseServer() {
  // Server CPU budget: every page, route and action comes through here, so this instance's CPU is counted even when the proxy runs elsewhere.
  const tick = cpuTick();
  if (tick) { try { after(tick); } catch { tick.catch(() => {}); } }
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* called from a Server Component: the proxy refreshes the session */ }
      },
    },
  });
}

export async function requireUser() {
  const sb = await supabaseServer();
  // Verified locally from the signed token: no extra round trip before every write. RLS is still the backstop.
  const { data } = await sb.auth.getClaims();
  if (!data?.claims?.sub) throw new Error("Not signed in");
  return { sb, user: { id: data.claims.sub, email: data.claims.email as string | undefined } };
}
