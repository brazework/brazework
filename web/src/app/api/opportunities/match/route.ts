import { matchNow } from "@/lib/opportunities";
import { getViewer, viewerFromToken } from "@/lib/supabase/server";

// POST /api/opportunities/match: Torch reads the member's signed work against the open roles, once for each
// change in either (lib/opportunities.ts). { changed } says whether there's something new to show.
export async function POST(req: Request) {
  const token = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(\S+)$/i)?.[1];
  const viewer = token ? await viewerFromToken(token) : await getViewer();
  if (!viewer?.user) return Response.json({ message: "Log in again." }, { status: 401 });
  const changed = await matchNow(viewer.supabase, viewer.user.id, viewer.profile?.first_name ?? "");
  return Response.json({ changed }, { headers: { "Cache-Control": "no-store" } });
}
