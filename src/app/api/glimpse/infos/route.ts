import type { NextRequest } from "next/server";
import { answerInfo } from "@/lib/glimpse-answer";
import type { GlimpseAbout } from "@/lib/glimpse-data";
import { pool } from "@/lib/batcher";

export const maxDuration = 30;

/**
 * POST { qs: ["k=tv:1399&p=17&ch=Tyrion&…", …] }: many `/api/glimpse/info` questions in one request (a title page's cast rows all ask at once).
 * Each query string is answered exactly as `/api/glimpse/info` would (same spoiler rules, from the library). The reply is newline-delimited JSON, one line per
 * question as soon as it is known: `{"i":0,"v":{…}}`, or `{"i":0,"err":1}` for one that failed
 * (a note still being looked up first sends `{"i":0,"e":1,"v":{…}}`: what is known, marked `pending`) (the others are unaffected). Signed-in only (src/proxy.ts).
 */
export async function POST(req: NextRequest) {
  let qs: unknown;
  try { qs = ((await req.json()) as { qs?: unknown }).qs; } catch { qs = null; }
  if (!Array.isArray(qs) || qs.length === 0 || qs.length > 24 || qs.some((x) => typeof x !== "string" || x.length > 700)) return Response.json({ error: "Bad batch" }, { status: 400 });
  const list = qs as string[];
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(ctl) {
      await pool(list, 12, async (q, i) => {
        let line: string;
        const early = (v: GlimpseAbout) => { try { ctl.enqueue(enc.encode(JSON.stringify({ i, e: 1, v }) + "\n")); } catch { /* the reader went away */ } };
        try { const a = await answerInfo(new URLSearchParams(q), early); line = a ? JSON.stringify({ i, v: a }) : JSON.stringify({ i, err: 1 }); }
        catch { line = JSON.stringify({ i, err: 1 }); }
        try { ctl.enqueue(enc.encode(line + "\n")); } catch { /* the reader went away */ }
      });
      try { ctl.close(); } catch { /* closed */ }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "private, no-store" } });
}
