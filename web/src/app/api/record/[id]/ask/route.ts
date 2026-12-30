import { z } from "zod";
import { copilotEnabled } from "@/lib/copilot";
import { dbFeatures } from "@/lib/db-features";
import { friendlyError } from "@/lib/forge";
import { BRAIN_FORMAT, BRAIN_SYSTEM, MAX_QUESTION, brainPrompt, parseBrain, recordAnswer } from "@/lib/record-brain";
import { loadRecordFacts } from "@/lib/record-facts";
import { getViewer, viewerFromToken } from "@/lib/supabase/server";
import { askTorchJson } from "@/lib/torch-json";

// POST /api/record/<member>/ask { question, before? }: asks a member's record a question. Members only (the
// session cookie, or the iPhone app's access token), with a daily limit of its own (supabase/opportunities.sql)
// that never touches the asker's Torch credits. Answers only from public signed work (lib/record-brain.ts).
const json = (status: number, message: string) => Response.json({ message }, { status });
const body = z.object({
  question: z.string().trim().min(3, "Ask a question.").max(MAX_QUESTION, "Keep it to one question, up to 300 characters."),
  before: z.array(z.object({ q: z.string().max(400), a: z.string().max(600) })).max(6).optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json(404, "No member with that record.");
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(400, parsed.error.issues[0]?.message ?? "Ask a question.");
  const { question, before } = parsed.data;
  const token = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(\S+)$/i)?.[1];
  const viewer = token ? await viewerFromToken(token) : await getViewer();
  if (!viewer?.user) return json(401, "Log in to ask this record a question.");
  const { supabase: db } = viewer;

  const on = (await dbFeatures()).opportunities;
  let asked: string | null = null;
  if (on) {
    const { data, error } = await db.rpc("ask_record", { p_member: id, p_question: question });
    if (error) return json(error.code === "P0001" ? 429 : 503, error.code === "P0001" ? error.message : friendlyError(error));
    asked = data as string;
  }
  const [facts, { data: person }] = await Promise.all([loadRecordFacts(db, id), db.from("profiles").select("first_name").eq("id", id).maybeSingle()]);
  const first = (person as { first_name?: string } | null)?.first_name ?? "";
  // No limit to hold Torch's spend to (the step hasn't run), or nothing to read: the record answers by itself.
  const raw = asked && facts.length && (await copilotEnabled()) ? await askTorchJson({ system: BRAIN_SYSTEM, user: brainPrompt(first, facts, question, before), format: BRAIN_FORMAT }) : null;
  const answer = (raw && parseBrain(raw, facts, first)) || recordAnswer(first, facts, question);
  if (asked && answer.found !== "outside") await db.rpc("settle_record_question", { p_id: asked, p_found: answer.found, p_missing: answer.missing });
  return Response.json(answer, { headers: { "Cache-Control": "no-store" } });
}
