import type Anthropic from "@anthropic-ai/sdk";
import { claudeClient, claudeRoute } from "@/lib/claude";
import { COPILOT_MODEL, copilotEnabled, copilotRequest, memberContext, taskPrompt } from "@/lib/copilot";
import { emberSystem, frame, runAgent } from "@/lib/copilot-agent";
import { pageLine } from "@/lib/copilot-page";
import { presetInstruction } from "@/lib/copilot-presets";
import { OFFER_CHOICES, SUGGEST_NEXT, TOOLS, WEB_SEARCH, makeExec } from "@/lib/copilot-tools";
import { nextLine } from "@/lib/copilot-text";
import { takeEmberCredits } from "@/lib/ember-quota";
import { followRefusal, threadMessages } from "@/lib/ember-thread";
import { jobBrief } from "@/lib/torch-jobs";
import { askPhotos } from "@/lib/ask-photos";
import { attachedLine, parseProofMedia } from "@/lib/proof-media";
import type { Glance } from "@/lib/link-read";
import { viewerFromToken } from "@/lib/supabase/server";

// POST /api/copilot: streams Copilot's reply as plain text, so it types out live in the UI.
// Signed in with the session cookie (the web) or "Authorization: Bearer <Supabase access token>" (the iPhone app).
// Questions ("ask") can use read-only tools; each lookup is announced in the stream as a frame
// (see copilot-agent.ts) so the UI can show "Searching clubs…".
// Errors come back as JSON { message } with a status: 400 bad input, 401 signed out,
// 429 daily limit reached, 503 Copilot not switched on.
const json = (status: number, message: string) => Response.json({ message }, { status });

export async function POST(req: Request) {
  const parsed = copilotRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(400, parsed.error.issues[0]?.message ?? "Check your request.");
  const r = parsed.data;
  // A free follow turn only carries on after a yes (lib/ember-thread.ts); checked before anything is spent.
  const notFollow = r.follow ? followRefusal(r.history ?? [], r.input) : "";
  if (notFollow) return json(400, notFollow);

  // The web sends its session cookie; the iPhone app sends its Supabase access token instead.
  const token = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(\S+)$/i)?.[1];
  const viewer = token ? await viewerFromToken(token) : undefined;
  if (token && !viewer) return json(401, "Log in again to ask Torch.");
  const ctx = await memberContext(viewer ?? undefined);
  if (!ctx) return json(401, "Log in again to ask Torch.");
  if (!(await copilotEnabled())) return json(503, "Torch isn't switched on here yet.");

  const credits = await takeEmberCredits(ctx.supabase, r.follow ? "follow" : r.task);
  // No free follow left (or the database step hasn't run): the page offers to carry on for a credit.
  if (!credits.ok && r.follow) return Response.json({ message: "Torch's free follow-ups for that question are used up.", follow: "refused" }, { status: 429 });
  if (!credits.ok) return json(credits.status, credits.message);

  const { instructions, maxTokens, effort } = taskPrompt(r);
  // The refusal fallback is a beta of Anthropic's own API; through the gateway it is left off.
  const fallbacks = claudeRoute() === "direct";
  // What happened to the cards of each earlier answer goes in with the turn after it (lib/ember-thread.ts).
  const messages: Anthropic.MessageParam[] = threadMessages(r.history ?? [], r.input, !!r.follow);
  const client = await claudeClient();
  // Asked from the bar on a project, club or event page: what that page is, read as the member.
  const here = r.task === "ask" ? await pageLine(ctx.supabase, ctx.userId, r.page) : "";
  // Photos and videos handed over with it: the member's own files only.
  const media = r.task === "ask" ? parseProofMedia(JSON.stringify(r.media ?? []), ctx.userId) : [];
  const photos = media.length ? await askPhotos(media, async (path) => (await ctx.supabase.storage.from("media").download(path)).data) : [];
  if (photos.length) messages[messages.length - 1] = { role: "user", content: [...photos, { type: "text", text: String(messages[messages.length - 1].content) }] };
  // Their own date, if it's within a day of ours (every timezone is).
  const today = r.today && Math.abs(Date.parse(`${r.today}T12:00:00Z`) - Date.now()) < 36 * 36e5 ? r.today : undefined;
  // A whole job, not a question (lib/torch-jobs.ts): what to do from start to finish.
  const job = r.task === "ask" ? jobBrief([...(r.history ?? []).filter((m) => m.role === "user").map((m) => m.content), r.input]) : "";
  // The rules first, cached; then what's particular to this member and this request.
  const system = emberSystem(ctx.rules, `${ctx.about}\n\n${instructions}${r.preset ? `\n\n${presetInstruction(r.preset)}` : ""}${job ? `\n\n${job}` : ""}${here ? `\n\n${here}\nThey asked from a small box over that page, so be brief: lead with the answer, at most about 90 words or four short bullets, about this page and nothing else. Skip what they can already see on it. If there is more worth saying, offer it as a next step.` : ""}${r.talk ? `\n\nThis is a conversation, not a report: answer in two or three plain sentences, reacting to the one thing in what they said that matters most, then at most one question. No headings, no bullet lists, and don't repeat their words back. Go longer only when they ask for a plan, a review or a write-up.` : ""}${today ? `\n\nToday is ${today} for the member.` : ""}${media.length ? `\n\n${attachedLine(media, photos.length)}` : ""}`);
  const abort = new AbortController();
  // Torch's numbers (supabase/ember-card-counts.sql): how many cards and sets of answer buttons this answer
  // prepared, counted once it ends. Numbers only; best-effort.
  let prepared = 0, offered = 0;
  const count = async () => {
    try {
      if (prepared) await ctx.supabase.rpc("ember_note", { p_what: "prepared", p_n: prepared });
      if (offered) await ctx.supabase.rpc("ember_note", { p_what: "choices", p_n: offered });
    } catch { /* counting never gets in the way */ }
  };

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const enc = new TextEncoder();
      const out = (s: string) => controller.enqueue(enc.encode(s));
      try {
        if (r.task === "ask") {
          // Torch's follow-ups (suggest_next) become the <<next: …>> line the page already reads; once per answer.
          let nexted = false;
          // Whether it has written any words: buttons never show without the question they answer.
          let worded = false;
          const onNext = (options: string[]) => { if (!nexted) { nexted = true; out(nextLine(options)); } };
          // What Torch has really opened, for a page that shows it (the ones that take `choices`).
          const onRead = (read: Glance) => { if (r.choices) out(frame({ read })); };
          if (photos.length) onRead({ kind: "photo", host: "", title: `${photos.length} ${photos.length === 1 ? "photo" : "photos"}`, read: "Seen" });
          const said = [r.input, ...(r.history ?? []).filter((m) => m.role === "user").map((m) => m.content)].join("\n");
          await runAgent({ client, model: COPILOT_MODEL, system, messages, tools: r.choices ? [...TOOLS, WEB_SEARCH, OFFER_CHOICES, SUGGEST_NEXT] : [...TOOLS, SUGGEST_NEXT], exec: makeExec(ctx.supabase, ctx.userId, (proposal) => { prepared++; out(frame({ proposal })); }, (choice, question) => { offered++; if (!worded && question) out(question); out(frame({ choice })); }, { carryOn: !!r.choices, onNext, onRead, said, media, today }), maxTokens, effort, fallbacks, signal: abort.signal, emit: (e) => { if (e.type === "text" && e.text.trim()) worded = true; out(e.type === "text" ? e.text : frame({ tool: e.name })); } });
        } else {
          const stream = client.messages.stream({ model: COPILOT_MODEL, max_tokens: maxTokens, system, messages, output_config: { effort } }, { signal: abort.signal });
          for await (const ev of stream) if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") out(ev.delta.text);
        }
        controller.close();
      } catch {
        if (!abort.signal.aborted) { out("\n\n[Torch stopped early. Try again.]"); controller.close(); }
      } finally {
        // Cards shown before a stop still count as prepared.
        await count();
      }
    },
    cancel() { abort.abort(); },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Copilot-Remaining": String(credits.remaining) } });
}
