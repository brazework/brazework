import { type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getViewer } from "@/lib/supabase/server";
import { autoPost, launchClaims, sign } from "@/lib/lti";

// LTI 1.3 OIDC authorization (step 2): the tool asks for an id_token. Brazework checks it's the person
// who started the launch, the right tool and its registered launch URL, uses the one-time state once,
// and posts a signed id_token to the tool (form_post). next.config.ts lets this one page post to a tool.
async function handle(request: NextRequest, p: URLSearchParams) {
  const fail = (msg: string, status = 400) => new Response(msg, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
  if (p.get("response_type") !== "id_token" || !(p.get("scope") ?? "").split(" ").includes("openid")) return fail("Unsupported request.");
  const state = p.get("lti_message_hint") ?? "";
  const { user, supabase } = await getViewer();
  if (!user || p.get("login_hint") !== user.id) return fail("Log in to Brazework as the person who opened the tool, then open it again.", 401);
  const admin = createAdminClient();
  if (!admin) return fail("Launches aren't set up on this server.", 503);
  const { data: l } = await admin.from("lti_launches").delete().eq("state", state).eq("uid", user.id).select("item_id, created_at").maybeSingle();
  const launch = l as { item_id: string; created_at: string } | null;
  if (!launch || Date.now() - Date.parse(launch.created_at) > 10 * 60_000) return fail("That launch expired. Open the tool again from the course.");
  const { data: it } = await supabase.from("course_items").select("id, title, community_id, lti_tools(client_id, deployment_id, launch_url), communities(name, course)").eq("id", launch.item_id).maybeSingle();
  const item = it as unknown as { id: string; title: string; community_id: string; lti_tools: { client_id: string; deployment_id: string; launch_url: string } | null; communities: { name: string; course: string | null } | null } | null;
  const tool = item?.lti_tools;
  if (!item || !tool) return fail("That tool isn't in your course.", 404);
  if (p.get("client_id") !== tool.client_id) return fail("Wrong client.");
  const redirect = p.get("redirect_uri") ?? "";
  if (redirect !== tool.launch_url) return fail("That launch URL isn't the one registered for this tool.");
  const [{ data: prof }, { data: mem }] = await Promise.all([
    supabase.from("profiles").select("first_name, last_name").eq("id", user.id).maybeSingle(),
    supabase.from("community_members").select("role").eq("community_id", item.community_id).eq("uid", user.id).maybeSingle(),
  ]);
  const pr = prof as { first_name: string; last_name: string } | null;
  const role = (mem as { role: string } | null)?.role ?? "member";
  const token = sign(launchClaims({
    issuer: request.nextUrl.origin, clientId: tool.client_id, deploymentId: tool.deployment_id, nonce: p.get("nonce") ?? "", userId: user.id,
    name: `${pr?.first_name ?? ""} ${pr?.last_name ?? ""}`.trim(), givenName: pr?.first_name ?? "", familyName: pr?.last_name ?? "", email: user.email ?? null,
    instructor: ["owner", "admin", "moderator"].includes(role), classId: item.community_id, classTitle: item.communities?.name ?? "", classLabel: item.communities?.course ?? "",
    itemId: item.id, itemTitle: item.title, targetLink: tool.launch_url, now: Date.now(),
  }));
  return new Response(autoPost(redirect, { id_token: token, state: p.get("state") ?? "" }), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

export async function GET(request: NextRequest) { return handle(request, request.nextUrl.searchParams); }
export async function POST(request: NextRequest) { return handle(request, new URLSearchParams(await request.text())); }
