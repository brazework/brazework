import { planNow } from "@/lib/career-load";
import { getViewer, viewerFromToken } from "@/lib/supabase/server";

// POST /api/career/plan: Torch works out this week's plan (lib/career-load.ts). One line of JSON for each step as
// it starts, then { done, message }: it takes most of a minute, and the page says what's happening.
export const maxDuration = 300;
export async function POST(req: Request) {
  const token = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(\S+)$/i)?.[1];
  const viewer = token ? await viewerFromToken(token) : await getViewer();
  if (!viewer?.user) return Response.json({ message: "Log in again." }, { status: 401 });
  const { supabase, user, profile } = viewer, enc = new TextEncoder();
  const body = new ReadableStream({
    async start(c) {
      const say = (v: unknown) => { try { c.enqueue(enc.encode(`${JSON.stringify(v)}\n`)); } catch { /* they left the page; the plan still saves */ } };
      say({ stage: "read" });
      const r = await planNow(supabase, user.id, profile?.field ?? "", (stage) => say({ stage })).catch(() => ({ ok: false, message: "Something went wrong. Try again." }));
      say({ done: r.ok, message: r.message });
      try { c.close(); } catch { /* already gone */ }
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
