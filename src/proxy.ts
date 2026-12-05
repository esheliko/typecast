import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { cpuLevel, cpuTick, onVercel } from "@/lib/cpu-budget";
import { blocked, LEVEL_COOKIE, RATE_PER_MIN } from "@/lib/cpu-level";

// /cal/<token>.ics is the calendar feed: it carries its own secret and the route checks it (a calendar app has no session cookie).
const OPEN = ["/login", "/offline", "/cal"];

// Requests per user (or address) in the current minute, per server instance: a runaway client loop gets 429 instead of burning CPU.
const hits = new Map<string, number>();
let hitsMinute = 0;
function tooMany(who: string): boolean {
  const m = Math.floor(Date.now() / 60_000);
  if (m !== hitsMinute) { hits.clear(); hitsMinute = m; }
  const n = (hits.get(who) ?? 0) + 1;
  hits.set(who, n);
  return n > RATE_PER_MIN;
}

export async function proxy(req: NextRequest, event?: NextFetchEvent) {
  // Server CPU budget (docs/features/cpu-budget.md): count this instance's CPU, report it at most once a minute after the response.
  const tick = cpuTick();
  if (tick) event?.waitUntil(tick);
  const res0 = await gate(req);
  // Tell the browser the level (it switches background prefetching off past "ok"); only when it changed.
  const level = cpuLevel();
  if ((req.cookies.get(LEVEL_COOKIE)?.value ?? "ok") !== level) {
    if (level === "ok") res0.cookies.delete(LEVEL_COOKIE);
    else res0.cookies.set(LEVEL_COOKIE, level, { path: "/", sameSite: "lax", secure: true, maxAge: 3600 });
  }
  return res0;
}

async function gate(req: NextRequest): Promise<NextResponse> {
  const path0 = req.nextUrl.pathname;
  const level = cpuLevel();
  // 429, not 503: the service worker swaps any 502-504 page for the self-retrying retry.html (a reload every 4 s would spend the very CPU being saved).
  if (blocked(level, path0, req.method === "POST" && req.headers.has("next-action"))) {
    if (path0.startsWith("/api/")) return NextResponse.json({ error: "Resting to stay within the server budget" }, { status: 429, headers: { "Retry-After": "600", "Cache-Control": "no-store" } });
    return NextResponse.rewrite(new URL("/resting.html", req.url), { status: 429, headers: { "Retry-After": "600", "Cache-Control": "no-store" } });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return new NextResponse("Typecast is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.", { status: 500 });

  let res = NextResponse.next({ request: req });
  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  // getClaims() checks the signed token locally (the project uses asymmetric signing keys), so there is no round trip to Supabase on every request.
  let user: Record<string, unknown> | null;
  try {
    user = (await sb.auth.getClaims()).data?.claims ?? null;
  } catch {
    // Auth backend unreachable. Never fail open and never show a bare 500: answer with a self-retrying page (or JSON for the API).
    if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "Temporarily unavailable" }, { status: 503, headers: { "Retry-After": "5" } });
    return NextResponse.rewrite(new URL("/retry.html", req.url), { status: 503, headers: { "Retry-After": "5", "Cache-Control": "no-store" } });
  }
  const path = req.nextUrl.pathname;
  if (path.startsWith("/api/") && onVercel() && tooMany(String(user?.sub ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "anon"))) {
    return NextResponse.json({ error: "Too many requests. Wait a minute." }, { status: 429, headers: { "Retry-After": "60" } });
  }
  const open = OPEN.some((p) => path === p || path.startsWith(p + "/"));

  if (!user && !open) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    const to = req.nextUrl.clone(); to.pathname = "/login"; to.search = "";
    return NextResponse.redirect(to);
  }
  if (user && path === "/login") {
    const to = req.nextUrl.clone(); to.pathname = "/"; to.search = "";
    return NextResponse.redirect(to);
  }
  return res;
}

export const config = {
  // The second entry skips static files by extension; "/api/:path*" makes sure no API path ever skips the sign-in check that way
  // (the routes themselves do not check: the proxy is their only gate, and they front paid TMDB/image keys).
  matcher: ["/api/:path*", "/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/|retry\\.html|resting\\.html|launch\\.html|.*\\.(?:png|jpg|jpeg|svg|ico|webp)$).*)"],
};
