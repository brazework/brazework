import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getViewer } from "@/lib/supabase/server";
import { ltiReady, randomState } from "@/lib/lti";

// Launching a tool from a module item (LTI 1.3 OIDC third-party login, step 1): Brazework sends the
// browser to the tool's login URL with who's launching (login_hint) and which item (lti_message_hint).
// The tool comes back to /api/lti/authorize. Row-level security decides whether this person can see the
// item; the one-time state is kept server-side (lti_launches).
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string; item: string }> }) {
  const { id, item } = await params;
  const { supabase, user } = await getViewer();
  if (!user) return NextResponse.redirect(new URL(`/login?next=/c/${id}/course`, request.nextUrl.origin), { status: 303 });
  if (!ltiReady()) return new Response("This tool can't open yet: Brazework's LTI key isn't set up (docs/lti.md).", { status: 503 });
  const { data } = await supabase.from("course_items").select("id, community_id, lti_tool_id, lti_tools(client_id, deployment_id, login_url, launch_url)").eq("id", item).eq("community_id", id).eq("kind", "lti").maybeSingle();
  const row = data as unknown as { id: string; lti_tools: { client_id: string; deployment_id: string; login_url: string; launch_url: string } | null } | null;
  if (!row?.lti_tools) return new Response("That tool isn't in this course.", { status: 404 });
  const state = randomState(), nonce = randomState();
  const admin = createAdminClient();
  if (!admin) return new Response("This tool can't open yet: the server isn't set up for launches.", { status: 503 });
  const { error } = await admin.from("lti_launches").insert({ state, nonce, item_id: row.id, uid: user.id });
  if (error) return new Response("The tool couldn't open. Try again.", { status: 500 });
  const u = new URL(row.lti_tools.login_url);
  u.searchParams.set("iss", request.nextUrl.origin);
  u.searchParams.set("login_hint", user.id);
  u.searchParams.set("target_link_uri", row.lti_tools.launch_url);
  u.searchParams.set("lti_message_hint", state);
  u.searchParams.set("client_id", row.lti_tools.client_id);
  u.searchParams.set("lti_deployment_id", row.lti_tools.deployment_id);
  return NextResponse.redirect(u, { status: 303 });
}
