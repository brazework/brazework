import { WHAT } from "@/lib/product";
import { EMBER_DAILY_LIMIT } from "@/lib/pricing";
import { createHash, randomBytes } from "node:crypto";
import { MCP_PROTOCOLS, MCP_TOOLS, absolutize, annotationsFor, mcpDb, scopeFlags, sourceArgs, tokenHash, toolsFor } from "@/lib/mcp";
import { actionPayload } from "@/lib/tool-actions";
import { findBuilders, talentAsk, type TalentData } from "@/lib/mcp-talent";
import { goalSummary, type GoalRead } from "@/lib/mcp-goal";
import { PLAYBOOKS, PLAYBOOK_INDEX_URI, PROMPTS, playbookMarkdown, playbookUri, playbooksIndexMarkdown, promptText } from "@/lib/mcp-playbooks";
import { mailer } from "@/lib/email";
import { CARD_HTML, CARD_MIME, CARD_URI, cardMeta, cardResourceMeta } from "@/lib/mcp-card";
import { nextStep, withFix } from "@/lib/mcp-results";
import { env } from "@/lib/env";
import { mcpServerInfo } from "@/lib/mcp-identity";
import { linkSignIn, looksLikeJwt, oauthEnabled, resourceMetadataUrl } from "@/lib/mcp-oauth";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildVouchEmail, type Relationship } from "@/lib/vouch-email";
import { armVouch } from "@/lib/vouch-ask";

// POST /api/mcp: Brazework's MCP server (Streamable HTTP, JSON responses, no session state).
// Clients send "Authorization: Bearer forge_…", a personal token from Settings → Your tools (/settings/tools),
// or sign in (lib/mcp-oauth.ts): the 401 points them to this server's OAuth metadata, and they come
// back with a Supabase access token, which becomes that sign-in's own token row.
// Tools (lib/mcp.ts) read and write through database functions that check the token; prompts and
// resources (lib/mcp-playbooks.ts) are the field playbooks: slash commands that turn the member's work
// in their own tools into posts, milestones and signature asks, always with their yes.
type Msg = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
const rpc = (id: Msg["id"], body: { result?: unknown; error?: { code: number; message: string } }, status = 200) =>
  Response.json({ jsonrpc: "2.0", id: id ?? null, ...body }, { status, headers: { "Cache-Control": "no-store" } });
// With the OAuth server on, a 401 also says where to sign in (RFC 9728), which is how clients like Claude,
// Cursor starts one-click connect.
async function unauthorized(message: string, origin: string) {
  const meta = (await oauthEnabled()) ? `, resource_metadata="${resourceMetadataUrl(origin)}"` : "";
  return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message } }, { status: 401, headers: { "WWW-Authenticate": `Bearer realm="Brazework", error="invalid_token"${meta}` } });
}
// Refusals say how to fix them (lib/mcp-results.ts), so the assistant can act on them or tell the member.
const toolError = (id: Msg["id"], text: string) => rpc(id, { result: { content: [{ type: "text", text: withFix(text) }], isError: true } });

const CARD_TOOLS = new Set(["log_milestone", "draft_milestone"]);
// One allowance for Torch and connected tools: 15 a day free, 50 on Plus (lib/pricing.ts), refilled at midnight UTC.
const ALLOWANCE_USED = `The member has used today's Torch allowance (${EMBER_DAILY_LIMIT.free} a day free, ${EMBER_DAILY_LIMIT.plus} on Plus), which connected tools share. It refills at midnight UTC; reading still works, and so does Brazework itself.`;
const ALLOWANCE_NOTE = ` Each thing a tool adds (a post, a milestone, a draft, an action) takes one unit of the member's daily Torch allowance, ${EMBER_DAILY_LIMIT.free} a day free and ${EMBER_DAILY_LIMIT.plus} on Plus; reading is free.`;

const ABOUT = WHAT;
function instructions(s: { canDraft: boolean; canPost: boolean }) {
  const reads = "These tools read the member's Brazework (profile and club-verified work, clubs, events, projects, notifications, messages, search, and a résumé of their signed work); verified company admins can also find builders by signed work (find_builders).";
  const playbooks = `For the tools people in each field use and the moments worth recording, read ${PLAYBOOK_INDEX_URI}; the prompts shipped, result, week, ask_signature and setup run the common workflows, club_week helps club officers, and career_fair gets the member ready for a career fair.`;
  const build = `When they sit down to work on something, open it with my_build: their next step, what's still broken, what they decided.${s.canDraft ? " When the session ends, offer save_progress: it waits as a private draft on the project, marked AI-assisted, and never posts." : ""}`;
  const acts = "add a project (create_project), update one (update_project), add a teammate from their clubs (add_teammate), RSVP to events (rsvp_event), join a club (join_club), accept an invite (accept_invite) and follow someone (follow_person)";
  if (s.canPost) return `${ABOUT} ${reads} ${build} They can also post a build update (post_update), log a milestone (log_milestone), ask someone to sign one (request_signature), ${acts} as the member, or leave any of these as drafts for them to approve in Brazework (draft_post, draft_milestone, or draft: true). Before each one, show the member exactly what you'll add (the words, the project, the proof) and wait for their yes in the chat; then do it and give them the link. If they say "later" or aren't sure, leave it as a draft. Write in their voice. ${playbooks} Results include links to open in Brazework, and a next step.`;
  if (s.canDraft) return `${ABOUT} ${reads} ${build} This token can't post: it leaves drafts that the member edits and approves in Brazework (draft_post, draft_milestone; and ${acts}, which wait as cards in their drafts and on Torch's page), so nothing happens without them. Write in their voice, with specifics. ${playbooks} Results include links to open in Brazework, and a next step.`;
  return `${ABOUT} ${reads} ${build} ${playbooks} Results include links to open in Brazework.`;
}
// Read before writing: my_inbox, then draft_reply. Messages are always drafts the member sends.
const MESSAGES = " Replies (draft_reply) always wait in the member's drafts: they send them from Brazework. Club officers can read a club's weekly brief (club_brief) and draft an announcement or an event (draft_announcement, draft_event) that they publish from Brazework; verifying milestones stays in Brazework.";

export async function GET() {
  return new Response("Brazework's MCP server takes POST requests. Connect a tool in Brazework → Settings → Your tools.", { status: 405, headers: { Allow: "POST" } });
}

export async function POST(req: Request) {
  const origin = new URL(req.url).origin;
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const db = mcpDb();
  let hash: string;
  let scopes: string[] = ["read"];
  if (looksLikeJwt(token)) {
    // Signed in from the assistant: this sign-in's token row (made on the first call).
    const linked = await linkSignIn(token);
    if (!linked.ok) return linked.status === 401 ? unauthorized(linked.message, origin) : rpc(null, { error: { code: -32603, message: linked.message } }, 503);
    ({ hash, scopes } = linked);
  } else {
    if (!/^forge_[A-Za-z0-9_-]{20,80}$/.test(token)) return unauthorized("Sign in to Brazework from your assistant, or add a token from Brazework → Settings → Your tools: Authorization: Bearer forge_…", origin);
    hash = tokenHash(token);
    // Who the token is for and what it may do (supabase/mcp-writes.sql); before that step, every token reads.
    let who = await db.rpc("mcp_token", { p_hash: hash });
    if (who.error?.code === "PGRST202") who = await db.rpc("mcp_user", { p_hash: hash });
    else if (who.data) scopes = ((who.data as { scopes?: string[] }).scopes ?? ["read"]);
    if (who.error) return rpc(null, { error: { code: -32603, message: who.error.code === "PGRST202" ? "AI tools aren't switched on on Brazework yet." : "Brazework couldn't check that token." } }, 503);
    if (!who.data) return unauthorized("That token isn't valid any more. Make a new one in Brazework → Settings → Your tools.", origin);
  }
  const can = scopeFlags(scopes);
  const tools = toolsFor(scopes);

  let msg: Msg;
  try { msg = (await req.json()) as Msg; } catch { return rpc(null, { error: { code: -32700, message: "Parse error" } }, 400); }
  if (Array.isArray(msg) || !msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return rpc(null, { error: { code: -32600, message: "Invalid request" } }, 400);
  // Notifications (no id) need no answer.
  if (msg.id === undefined) return new Response(null, { status: 202 });

  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion ?? "");
      return rpc(msg.id, { result: {
        protocolVersion: MCP_PROTOCOLS.includes(asked) ? asked : MCP_PROTOCOLS[1],
        capabilities: { tools: { listChanged: false }, prompts: { listChanged: false }, resources: { listChanged: false } },
        serverInfo: mcpServerInfo(env.siteUrl),
        instructions: instructions(can) + (can.canDraft ? MESSAGES : "") + (can.canDraft ? ALLOWANCE_NOTE : ""),
      } });
    }
    case "ping":
      return rpc(msg.id, { result: {} });
    case "tools/list":
      // The milestone tools name the in-chat card (lib/mcp-card.ts); hosts without MCP Apps ignore it.
      return rpc(msg.id, { result: { tools: tools.map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, annotations: annotationsFor(t), ...(CARD_TOOLS.has(t.name) ? { _meta: cardMeta } : {}) })) } });
    case "prompts/list":
      return rpc(msg.id, { result: { prompts: PROMPTS } });
    case "prompts/get": {
      const name = String(msg.params?.name ?? "");
      const raw = (msg.params?.arguments ?? {}) as Record<string, unknown>;
      const args = Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "string").map(([k, v]) => [k, String(v).slice(0, 300)]));
      const text = promptText(name, args, can);
      const def = PROMPTS.find((p) => p.name === name);
      if (!text || !def) return rpc(msg.id, { error: { code: -32602, message: `Unknown prompt: ${name}` } });
      return rpc(msg.id, { result: { description: def.description, messages: [{ role: "user", content: { type: "text", text } }] } });
    }
    case "resources/list":
      return rpc(msg.id, { result: { resources: [
        { uri: PLAYBOOK_INDEX_URI, name: "playbooks", title: "Brazework playbooks", description: "One playbook per field: the tools that connect, the moments worth recording, who signs.", mimeType: "text/markdown" },
        ...PLAYBOOKS.map((p) => ({ uri: playbookUri(p), name: `playbook-${p.id}`, title: `${p.field} playbook`, description: `How people in ${p.field} turn their work into their Brazework record.`, mimeType: "text/markdown" })),
        { uri: CARD_URI, name: "milestone-card", title: "Milestone card", description: "How a milestone looks in the chat, with its proof and what happens next.", mimeType: CARD_MIME },
      ] } });
    case "resources/read": {
      const uri = String(msg.params?.uri ?? "");
      if (uri === CARD_URI) return rpc(msg.id, { result: { contents: [{ uri, mimeType: CARD_MIME, text: CARD_HTML, _meta: cardResourceMeta }] } });
      const p = PLAYBOOKS.find((x) => playbookUri(x) === uri);
      const text = uri === PLAYBOOK_INDEX_URI ? playbooksIndexMarkdown() : p ? playbookMarkdown(p) : null;
      if (!text) return rpc(msg.id, { error: { code: -32002, message: `Resource not found: ${uri}` } });
      return rpc(msg.id, { result: { contents: [{ uri, mimeType: "text/markdown", text }] } });
    }
    case "tools/call": {
      const tool = MCP_TOOLS.find((t) => t.name === msg.params?.name);
      if (!tool) return rpc(msg.id, { error: { code: -32602, message: `Unknown tool: ${String(msg.params?.name)}` } });
      if (tool.needs === "post" && !can.canPost) return toolError(msg.id, can.canDraft
        ? `This token can't post for you. Leave it as a draft instead (draft_post, draft_milestone) for the member to approve in Brazework, or turn on "Can post" for it in Brazework → Settings → Your tools.`
        : `This token can only read. To let this tool post for you, turn on "Can post" for it in Brazework → Settings → Your tools.`);
      if (tool.needs === "draft" && !can.canDraft) return toolError(msg.id, "This token can only read. Make a new token in Brazework → Settings → Your tools to leave drafts for the member to approve.");
      const input = (msg.params?.arguments ?? {}) as Record<string, unknown>;
      if (tool.name === "search" && String(input.query ?? "").trim().length < 2) return toolError(msg.id, "Give at least 2 characters to search for.");
      // What a tool adds takes one unit of the member's daily allowance, the one Torch uses (supabase/mcp-allowance.sql).
      if (tool.writes || tool.needs || tool.act) {
        const take = await db.rpc("mcp_take", { p_hash: hash });
        if (!take.error && take.data === -1) return toolError(msg.id, ALLOWANCE_USED);
      }
      if (tool.name === "request_signature") return requestSignature(msg.id, hash, tool.args(input));
      // Actions shared with Torch (lib/tool-actions.ts): done with a token that posts, else drafted.
      const { data, error } = tool.act
        ? await db.rpc("mcp_act", { p_hash: hash, p_kind: tool.act, p_payload: actionPayload(tool.act, input), p_draft: tool.draftOnly === true || !can.canPost || input.draft === true, ...sourceArgs(input) })
        : await db.rpc(tool.rpc, { p_hash: hash, ...tool.args(input) });
      // find_builders: /talent's rows from the database, ranked by /talent's own code (lib/mcp-talent.ts).
      if (tool.name === "find_builders" && data) return ok(msg.id, findBuilders(data as TalentData, talentAsk(input)), tool.name);
      // my_goal: the path and next step with the app's own goalPath() (lib/mcp-goal.ts).
      if (tool.name === "my_goal" && data) return ok(msg.id, goalSummary(data as GoalRead), tool.name);
      // A rule the member's post broke (P0001: not your project, too fast, …) is said as it is.
      if (error) return toolError(msg.id, error.code === "P0001" ? error.message : error.code === "PGRST202" ? "That isn't switched on on Brazework yet. Try again in a few minutes." : "Brazework couldn't answer that right now. Try again.");
      return ok(msg.id, data, tool.name);
    }
    default:
      return rpc(msg.id, { error: { code: -32601, message: `Method not found: ${msg.method}` } });
  }
}

// Writes also say what happens next and where to see it (lib/mcp-results.ts).
function ok(id: Msg["id"], data: unknown, tool = "") {
  const plain = absolutize(data, env.siteUrl);
  const step = nextStep(tool, plain, env.siteUrl);
  const out = step && plain && typeof plain === "object" && !Array.isArray(plain) ? { ...plain, ...step } : plain;
  const structured = Array.isArray(out) ? { items: out } : out;
  return rpc(id, { result: { content: [{ type: "text", text: JSON.stringify(out, null, 2) }], structuredContent: structured } });
}

// A signature ask, as lib/vouch-ask.ts makes one from the app: the database checks every guard
// (supabase/vouches.sql) and makes the ask unarmed; the server makes the link, arms the ask with its hash
// (armVouch, service role only, supabase/vouch-links.sql), and the link goes out by email. The hash
// passed to mcp_request_vouch opens nothing. Nobody can answer an ask whose email never went out, so a
// failed send withdraws it.
async function requestSignature(id: Msg["id"], hash: string, args: Record<string, unknown>) {
  const mail = mailer();
  const admin = createAdminClient();
  if (!mail.enabled || !admin) return toolError(id, "Brazework's email isn't available right now, so the ask can't be sent. Try again later, or ask from the milestone in Brazework.");
  const placeholder = createHash("sha256").update(randomBytes(32)).digest("hex");
  const { data, error } = await mcpDb().rpc("mcp_request_vouch", { p_hash: hash, ...args, p_token_hash: placeholder });
  if (error) return toolError(id, error.code === "P0001" ? error.message : error.code === "42501" ? "You can only ask about your own milestones (open_milestones in my_projects)." : error.code === "PGRST202" ? "That isn't switched on on Brazework yet. Try again in a few minutes." : "Brazework couldn't send that right now. Try again.");
  const r = data as { vouch_id: number; member: string; title: string; project: string; milestone_url: string };
  const withdraw = () => admin.from("milestone_vouches").update({ state: "withdrawn" }).eq("id", r.vouch_id);
  const link = await armVouch(admin, r.vouch_id);
  if (!link) { await withdraw(); return toolError(id, "Brazework couldn't send that right now. Try again."); }
  const email = String(args.p_email);
  const sent = await mail.send({ to: email, ...buildVouchEmail({ member: r.member, title: r.title, project: r.project, relationship: args.p_relationship as Relationship, link: `${env.siteUrl}/vouch/${link}` }) });
  if (!sent.ok) {
    await withdraw();
    return toolError(id, "Brazework couldn't send the email. Check the address and try again.");
  }
  return ok(id, { status: "asked", email, milestone: r.title, milestone_url: r.milestone_url, next: `We emailed ${email} a one-time link. The member is notified when they answer.` });
}
