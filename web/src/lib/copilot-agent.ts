import type { ProofMedia } from "@/lib/proof-media";
import type { GoalKind } from "@/lib/goals";
import type { Glance } from "@/lib/link-read";
import type Anthropic from "@anthropic-ai/sdk";

// Copilot's tool loop, kept free of Next.js and Supabase so it can be tested against a mock API.
// Each round streams Claude's text out as it arrives. If Claude asks for tools, they run (as the
// member, through the caller's exec), their results go back, and the next round continues.

// What the UI says while a tool runs, and in the "Checked:" line after.
export const TOOL_LABEL: Record<string, { doing: string; done: string }> = {
  search_clubs: { doing: "Searching clubs", done: "clubs" },
  upcoming_events: { doing: "Checking upcoming events", done: "events" },
  find_people: { doing: "Finding people", done: "people" },
  my_profile: { doing: "Reading your profile", done: "your profile" },
  my_record: { doing: "Reading your signed work", done: "your record" },
  whats_new: { doing: "Checking what's new", done: "what's new" },
  propose_project_edit: { doing: "Drafting a project update", done: "a project update" },
  propose_goal: { doing: "Drafting a goal", done: "a goal" },
  propose_memory: { doing: "Noting that", done: "something to remember" },
  my_build: { doing: "Opening your build", done: "your build" },
  save_to_build: { doing: "Saving where you got to", done: "a private draft on your build" },
  club_overview: { doing: "Looking at your club", done: "your club" },
  propose_post: { doing: "Drafting a post", done: "a post draft" },
  propose_milestone: { doing: "Drafting a milestone", done: "a milestone draft" },
  propose_signature: { doing: "Drafting an ask to sign", done: "an ask to sign" },
  propose_join_club: { doing: "Preparing to join", done: "a club" },
  propose_follow: { doing: "Preparing a follow", done: "a person" },
  propose_event: { doing: "Drafting an event", done: "an event draft" },
  club_report: { doing: "Reading this week's club report", done: "the club report" },
  verify_queue: { doing: "Checking the verification queue", done: "the verify queue" },
  propose_club_post: { doing: "Drafting a club post", done: "a club post draft" },
  read_link: { doing: "Reading your link", done: "your link" },
  github_repo: { doing: "Reading the GitHub repo", done: "GitHub" },
  github_user: { doing: "Looking at their GitHub", done: "GitHub" },
  propose_project: { doing: "Drafting a project", done: "a project draft" },
  propose_club: { doing: "Drafting a club", done: "a club draft" },
  propose_rsvp: { doing: "Saving you a spot", done: "an RSVP" },
  find_opportunities: { doing: "Reading the openings against your signed work", done: "openings" },
  my_plan: { doing: "Reading your plan", done: "your plan" },
  record_questions: { doing: "Checking what people asked your record", done: "questions to your record" },
  propose_apply: { doing: "Preparing your proof to send", done: "proof to send" },
  propose_message: { doing: "Drafting a message", done: "a message draft" },
  web_search: { doing: "Searching the web", done: "the web" },
};


// Something Copilot prepared for the member to confirm. Copilot never saves anything itself:
// the card shows this, the member edits or confirms, and the app's normal server action runs.
// new_project: the work is on something new, and confirming the card starts that project first (project_id
// is "" until then). media: photos and videos the member handed over, which are the proof.
type OnCard = { new_project?: boolean; media?: ProofMedia[] };
// `then`: what Torch will do next once this card is confirmed, in the member's words ("log the milestone on
// it"), when the card is one step of a job they asked for (the spec's part 3).
export type Proposal = { id: string; then?: string } & (
  // What the member is working toward (supabase/goals.sql). visible starts false: the member chooses on the card.
  | { kind: "goal"; goal_kind: GoalKind; target: string; title: string; why: string }
  // Something to carry over to the next chat (supabase/ember-memory.sql). Saved only when confirmed.
  | { kind: "memory"; body: string }
  | { kind: "post"; body: string; postKind: "update" | "question" | "result" | "project"; tags: string[]; project_id?: string }
  | { kind: "milestone"; project_id: string; project_title: string; club_id: string; club_name: string; title: string; evidence: string; detail: string; achieved_on: string } & OnCard
  // A person who saw the work signs it (supabase/vouches.sql). milestone_id is "" for a new milestone,
  // or the member's own milestone that is still waiting. email may be "": the member types it on the card.
  | { kind: "signature"; milestone_id: string; project_id: string; project_title: string; title: string; evidence: string; detail: string; achieved_on: string; email: string; relationship: string } & OnCard
  | { kind: "join"; club_id: string; club_name: string; privacy: "public" | "approval" }
  | { kind: "follow"; person_id: string; name: string; headline: string }
  | { kind: "event"; club_id: string; club_name: string; title: string; description: string; type: string; format: string; location: string; topic: string; starts_at: string; ends_at: string }
  | { kind: "club_post"; club_id: string; club_name: string; body: string; postKind: "update" | "question" | "result" | "project" }
  // A new club or study group (lib/torch-club.ts), made as the Start a community page makes it.
  | { kind: "club"; name: string; about: string; field: string; club_type: "field" | "study" | "project"; privacy: "public" | "approval"; topics: string[]; course: string; term: string; meets: string }
  | { kind: "project"; title: string; summary: string; details: string; link: string; tags: string[]; status: "in_progress" | "completed"; year: string; source: string }
  | { kind: "review"; milestone_id: string; club_name: string; member: string; title: string; detail: string; evidence: string; verify: boolean; note: string }
  | { kind: "rsvp"; event_id: string; title: string; starts_at: string; where: string; going: number; cancel?: boolean }
  | { kind: "message"; person_id: string; name: string; headline: string; body: string; accepts?: { conversation_id: string } }
  // Signed work sent to a company's opening (supabase/opportunities.sql). results: the member's own signed, public ones.
  | { kind: "apply"; role_id: string; title: string; company: string; note: string; results: { id: string; title: string }[]; needs: string[] }
  // From AI tools over MCP too (supabase/tool-actions.sql): the same kinds, so a tool's draft is a Torch card.
  | { kind: "project_edit"; project_id: string; project_title: string; summary?: string; details?: string; link?: string; specs?: Spec[]; before: { summary: string; details: string; link: string; specs: Spec[] } }
  | { kind: "invite"; code: string; club_id: string; club_name: string }
  | { kind: "teammate"; project_id: string; project_title: string; person_id: string; name: string; headline: string; role: "member" | "viewer" }
);
export type Spec = { label: string; value: string };

// Answers Torch offers the member to tap (offer_choices; lib/ember-thread.ts). Shown as buttons under the
// answer, never saved as anything.
export type Choice = { id: string; options: string[] };

// Tools that hand the turn to the member: they aren't announced as a lookup ("Checking…"), and once one
// has worked the answer ends there instead of spending another round on a closing sentence.
// suggest_next (BRA-66) is the follow-up line, made by code instead of typed by the model.
export const ASKS_MEMBER = ["offer_choices", "suggest_next"];

export type AgentEvent = { type: "text"; text: string } | { type: "tool"; name: string };

// Prompt caching. A request renders tools, then system, then messages, and a cache entry covers
// everything up to its marker. So the fixed part goes first and carries the marker: Torch's rules,
// and before them the tool list. Every member's question reads that from the cache at a tenth of the
// price. The member's details, the task and the page they asked from come after it. Nothing that
// changes per request (a date, an id) may go into `rules`, or every request misses. The marker only
// takes effect once the prefix reaches the model's minimum (1,024 tokens on Claude Sonnet 5: the
// rules plus the tools do; the rules alone don't), and below it the request is simply uncached.
// Tested in tests/ember-cache.test.ts.
export function emberSystem(rules: string, rest: string): Anthropic.TextBlockParam[] {
  const fixed: Anthropic.TextBlockParam = { type: "text", text: rules, cache_control: { type: "ephemeral" } };
  return rest.trim() ? [fixed, { type: "text", text: rest }] : [fixed];
}

// Rounds of tools in one answer: enough to read GitHub, read the record, prepare a few cards and offer
// the follow-ups (BRA-66: 8, was 6).
export const MAX_ROUNDS = 8;
// What the member reads when an answer is cut off. Said out loud: the loop used to return without a
// word, so an answer cut off mid-card would read as a card that never came.
export const OUT_OF_ROOM = "[Torch ran out of room on that one. Ask for it in smaller pieces.]";
export const OUT_OF_ROUNDS = "[Torch reached its lookup limit for one answer. Try a narrower question.]";
// A request the model's safety checks declined, with no answer from the fallback either.
export const REFUSED = "[Torch can't help with that one. Try asking another way.]";

// How hard the model thinks (output_config.effort). Thinking counts toward max_tokens, so callers size
// max_tokens for thinking plus the reply. Medium for Torch's answers with tools; low for short writing.
export type Effort = "low" | "medium" | "high";

// One round's stream, read the same way whichever endpoint it came from.
type RoundStream = AsyncIterable<{ type: string; delta?: { type: string; text?: string; citation?: { type: string; url?: string; title?: string | null } }; content_block?: { type: string; name?: string } }> & { finalMessage: () => Promise<{ stop_reason: string | null; content: Anthropic.ContentBlock[] }> };

/** Pages an answer quoted, under it: shown, copied and saved with the words, on the web and the iPhone. */
export const sourceLines = (sources: Map<string, string>) =>
  sources.size ? `\n\n**Sources**\n${[...sources].slice(0, 6).map(([url, title]) => `- ${title ? `${title}: ` : ""}${url}`).join("\n")}` : "";
// Words written just before a tool call come back from the current models as a hidden note, not as text
// (platform.claude.com, "Progress updates"). suggest_next is the last thing Torch calls, so a whole answer could
// vanish in front of it. Until the member has seen words since the last lookup, it is held and Torch is asked to write.
const WRITE_NOW = { kept: true, note: "Kept for under your answer. The member has seen no words from you yet: anything written before this call stayed hidden. Write your whole answer now, in full, and call nothing after it." };

export async function runAgent(opts: {
  client: Anthropic;
  model: string;
  system: string | Anthropic.TextBlockParam[];
  messages: Anthropic.MessageParam[];
  tools: Anthropic.ToolUnion[];
  exec: (name: string, input: unknown) => Promise<unknown>;
  emit: (e: AgentEvent) => void;
  maxRounds?: number;
  maxTokens?: number;
  signal?: AbortSignal;
  endsTurn?: string[];
  effort?: Effort;
  /** Server-side refusal fallback (direct to Anthropic only; the gateway may not pass the beta). */
  fallbacks?: boolean;
}) {
  const { client, model, system, tools, exec, emit, maxRounds = MAX_ROUNDS, maxTokens = 1000, signal, endsTurn = ASKS_MEMBER, effort, fallbacks = false } = opts;
  const messages = [...opts.messages];
  // What Claude writes before a tool and after it are separate thoughts, but they arrive as one run
  // of text ("…on the card.I've put together…"). The first text after a tool starts a new paragraph,
  // unless the line breaks are already there. `tail` is the end of the text sent so far.
  let tail = "";
  let afterTool = false;
  // Whether the member has seen words since the last lookup; the follow-ups held until they have; pages quoted.
  let told = false;
  let held: Anthropic.ToolUseBlock | null = null;
  const sources = new Map<string, string>();
  const finish = async () => {
    const s = sourceLines(sources);
    if (s) emit({ type: "text", text: s });
    if (held) await exec(held.name, held.input).catch(() => null);
  };
  const say = (text: string) => {
    if (!text) return;
    if (afterTool && tail) {
      const have = (/\n*$/.exec(tail)?.[0].length ?? 0) + (/^\n*/.exec(text)?.[0].length ?? 0);
      if (have < 2) text = "\n".repeat(2 - have) + text;
    }
    afterTool = false;
    tail = (tail + text).slice(-2);
    emit({ type: "text", text });
  };
  for (let round = 0; round < maxRounds; round++) {
    // Top-level cache_control: each round also caches the conversation so far, so the next tool
    // round reads it back instead of paying for it again (on top of the rules' own marker).
    const params = { model, max_tokens: maxTokens, system, messages, tools, cache_control: { type: "ephemeral" as const }, ...(effort ? { output_config: { effort } } : {}) };
    // A refusal on the newest models is re-run on the fallback model in the same call (BRA-66).
    const stream = (fallbacks
      ? client.beta.messages.stream({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } as Parameters<typeof client.beta.messages.stream>[0], { signal })
      : client.messages.stream(params, { signal })) as unknown as RoundStream;
    let wrote = false;
    for await (const ev of stream) {
      if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta" && ev.delta.text) { wrote = true; told = true; say(ev.delta.text); }
      const c = ev.type === "content_block_delta" && ev.delta?.type === "citations_delta" ? ev.delta.citation : undefined;
      if (c?.type === "web_search_result_location" && c.url?.startsWith("https://")) sources.set(c.url, (c.title ?? "").replace(/[\s*<>|]+/g, " ").trim().slice(0, 90));
      // A search runs on Anthropic's side, inside the round: say so as it starts.
      if (ev.type === "content_block_start" && ev.content_block?.type === "server_tool_use") { told = false; afterTool = true; emit({ type: "tool", name: ev.content_block.name ?? "web_search" }); }
    }
    const final = await stream.finalMessage();
    // Out of tokens mid-answer or mid-card: a half-written card can't be shown, so say what happened.
    if (final.stop_reason === "max_tokens") { emit({ type: "text", text: `\n\n${OUT_OF_ROOM}` }); return; }
    if (final.stop_reason === "refusal") { emit({ type: "text", text: `${wrote || tail ? "\n\n" : ""}${REFUSED}` }); return; }
    // A long search paused: hand the turn back as it is, and it carries on.
    if (final.stop_reason === "pause_turn") { messages.push({ role: "assistant", content: final.content as Anthropic.ContentBlockParam[] }); continue; }
    if (final.stop_reason !== "tool_use") { await finish(); return; }
    afterTool = true;
    const uses = final.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    // The whole turn goes back unchanged: thinking blocks included, which the newest models check.
    messages.push({ role: "assistant", content: final.content as Anthropic.ContentBlockParam[] });
    const results: Anthropic.ToolResultBlockParam[] = [];
    let handedOver = false;
    if (uses.some((u) => !endsTurn.includes(u.name) && !u.name.startsWith("propose_"))) told = false;
    for (const u of uses) {
      const asks = endsTurn.includes(u.name);
      if (u.name === "suggest_next" && asks && !told && !held) {
        held = u;
        results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(WRITE_NOW) });
        continue;
      }
      if (u.name === "suggest_next") held = null;
      if (!asks) emit({ type: "tool", name: u.name });
      let out: unknown;
      try {
        out = await exec(u.name, u.input);
      } catch {
        out = { error: "That lookup failed. Answer without it, and say so." };
      }
      results.push({ type: "tool_result", tool_use_id: u.id, content: JSON.stringify(out).slice(0, 8000) });
      // A refused offer (bad answers) goes back to Torch like any error, and it carries on.
      if (asks && !(out && typeof out === "object" && "error" in out)) handedOver = true;
    }
    // The turn ends with the hand-over only when nothing else in the round needs Torch to read a result
    // (cards are already on screen); a lookup alongside it still gets its answer.
    if (handedOver && uses.every((u) => endsTurn.includes(u.name) || u.name.startsWith("propose_"))) { if (!held) await finish(); return; }
    messages.push({ role: "user", content: results });
  }
  await finish();
  emit({ type: "text", text: `\n\n${OUT_OF_ROUNDS}` });
}

// The text stream carries status events between record separators (\u001E), which never appear in
// normal text: "\u001E{"tool":"search_clubs"}\u001E". parseStream splits them back out.
export const RS = "\u001E";
// `read`: what a page, repository or photo turned out to be, sent once Torch really has it, so the page can
// show the work as it happens (components/copilot/work-trail.tsx). Only sent to a page that asked for it.
export const frame = (e: { tool: string } | { proposal: Proposal } | { choice: Choice } | { read: Glance }) => `${RS}${JSON.stringify(e)}${RS}`;
// What an answer is made of, in the order it arrived: text, then the card Torch prepared, then the
// text after it. Rendering in this order means a card never gets pushed down by words arriving above it.
export type Segment = { type: "text"; text: string } | { type: "proposal"; proposal: Proposal };

export function parseStream(raw: string): { text: string; tools: string[]; proposals: Proposal[]; segments: Segment[]; choice: Choice | null; reads: Glance[] } {
  const parts = raw.split(RS);
  let text = "";
  const tools: string[] = [];
  const proposals: Proposal[] = [];
  const segments: Segment[] = [];
  let choice: Choice | null = null;
  const reads: Glance[] = [];
  const addText = (t: string) => {
    if (!t) return;
    const last = segments[segments.length - 1];
    if (last?.type === "text") last.text += t;
    else segments.push({ type: "text", text: t });
  };
  parts.forEach((p, i) => {
    if (i % 2 === 0) { text += p; addText(p); return; }
    try {
      const e = JSON.parse(p) as { tool?: string; proposal?: Proposal; choice?: Choice; read?: Glance };
      if (e.read && typeof e.read.title === "string") reads.push(e.read);
      if (e.tool) tools.push(e.tool);
      // One set of answers per message: if Torch offered twice, the last stands.
      if (e.choice && Array.isArray(e.choice.options)) choice = e.choice;
      if (e.proposal) { proposals.push(e.proposal); segments.push({ type: "proposal", proposal: e.proposal }); }
    } catch { /* a frame still arriving */ }
  });
  return { text, tools, proposals, segments, choice, reads };
}
