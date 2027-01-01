import type { SupabaseClient } from "@supabase/supabase-js";
import type Anthropic from "@anthropic-ai/sdk";
import { claudeClient, claudeModel, claudeRoute } from "@/lib/claude";
import { COPILOT_MODEL } from "@/lib/copilot";
import { answersOf, checkBrief, rulesBrief, type Brief } from "./brief";
import { fileName, looksReadable, pickFiles, withFiles } from "./files";
import { EVALUATOR, INTERVIEWER, PLANNER, READER, REPORTER } from "./prompts";
import { say as line } from "./say";
import { settle, type Finding, reviewNote, fieldLabel,
  CLOSING, PROMPT_VERSION, blocks, buildReceipt, buildReport, evaluate, introLine, needsReview, nextTurn, planQuestions, readEvidence, leaksIn,
  type Artifact, type Evidence, type Judged, type Question, type Receipt, type Result, type Spot, type Turn, withoutCodes,
} from "./rules";

// Torch interviews, run and saved (Linear BRA-161). The server calls these with the service-role client
// after lib/torch/actions.ts has checked who is asking (the link's hash, or the signed-in owner). Each
// step asks Claude when there's a route and checks the reply (lib/torch/prompts.ts); otherwise, or when
// a reply doesn't check out, it uses the rules (lib/torch/rules.ts). Every model call is logged in
// torch_runs, so spend can be counted per company. Enforcement and the result are always code.

type Admin = SupabaseClient;
export type InterviewRow = {
  id: string; origin: "invited" | "self_started" | "club"; org_id: string | null; owner_id: string | null; title: string; field: string | null;
  skills: string[]; described_only: boolean; state: "sent" | "started" | "submitted" | "reported" | "withdrawn"; consented_at: string | null;
  expires_at: string; submitted_at?: string | null; result: Result | null; report: Record<string, unknown>;
  candidate_id?: string | null; // an invited candidate who kept their card (supabase/torch-keep.sql)
};

type Agent = { agent: "reader" | "planner" | "interviewer" | "evaluator" | "reporter" };
/** One model call, logged. Null when Torch is off or the call fails: the caller uses the rules. */
async function ask(admin: Admin, row: InterviewRow, step: Agent & { system: string; format?: { type: "json_schema"; schema: Record<string, unknown> } }, user: string | Anthropic.ContentBlockParam[], limit: { timeout: number; maxRetries: number; max?: number } = { timeout: 40_000, maxRetries: 1 }): Promise<string | null> {
  const route = claudeRoute();
  if (route === "off") return null;
  const t0 = Date.now();
  const model = claudeModel(COPILOT_MODEL, route);
  try {
    const res = await (await claudeClient(route)).messages.create(
      { model, max_tokens: limit.max ?? 2000, output_config: { effort: "low", ...(step.format ? { format: step.format } : {}) }, system: step.system, messages: [{ role: "user", content: user }] },
      { timeout: limit.timeout, maxRetries: limit.maxRetries },
    );
    await log(admin, row, step.agent, model, Date.now() - t0, res.usage?.input_tokens ?? 0, res.usage?.output_tokens ?? 0, null);
    return res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  } catch (e) {
    await log(admin, row, step.agent, model, Date.now() - t0, 0, 0, e instanceof Error ? e.message.slice(0, 400) : "error");
    return null;
  }
}

// Tokens are kept; cost_usd stays 0 here and is priced from the tokens when spend is reported.
async function log(admin: Admin, row: InterviewRow, agent: string, model: string, ms: number, inTok: number, outTok: number, error: string | null) {
  await admin.from("torch_runs").insert({
    interview_id: row.id, org_id: row.org_id, owner_id: row.owner_id, agent, prompt_version: PROMPT_VERSION, model,
    input_tokens: inTok, output_tokens: outTok, latency_ms: ms, error,
  });
}

export async function loadArtifacts(admin: Admin, id: string): Promise<(Artifact & { bytes: number | null; leak_flags: { level: string }[]; leak_decision: string })[]> {
  const { data } = await admin.from("interview_artifacts").select("id, kind, body, link_url, storage_path, mime, bytes, leak_flags, leak_decision").eq("interview_id", id).order("created_at");
  return (data ?? []) as never;
}
export async function loadTurns(admin: Admin, id: string): Promise<Turn[]> {
  const { data } = await admin.from("interview_turns").select("seq, speaker, kind, evidence_labels, body").eq("interview_id", id).order("seq");
  return (data ?? []) as Turn[];
}
export async function loadEvidence(admin: Admin, id: string): Promise<Evidence[]> {
  const { data } = await admin.from("interview_evidence").select("label, artifact_id, kind, location, summary").eq("interview_id", id).order("created_at");
  return ((data ?? []) as Evidence[]).sort((a, b) => Number(a.label.slice(1)) - Number(b.label.slice(1)));
}
const planOf = (row: InterviewRow): Question[] => (Array.isArray(row.report?.plan) ? (row.report.plan as Question[]) : []);

async function addTurn(admin: Admin, id: string, seq: number, t: Omit<Turn, "seq">) {
  const { error } = await admin.from("interview_turns").insert({ interview_id: id, seq, ...t });
  if (error) throw new Error(error.message);
}

/** They shared only files, and Torch couldn't read any of them: it needs their words. */
export class Unreadable extends Error {}
/** How many times Torch reads what one interview shared, before it works from the person's words alone. */
const MAX_READS = 8;

/** The photos and PDFs, opened. Confidential work is described, never uploaded, so nothing is opened for it. */
async function openFiles(admin: Admin, row: InterviewRow, artifacts: Awaited<ReturnType<typeof loadArtifacts>>) {
  const files = artifacts.filter((a) => (a.kind === "photo" || a.kind === "file") && a.storage_path && !a.body);
  if (row.described_only || claudeRoute() === "off") return { open: [], missed: files.map((a) => fileName(a.storage_path)) };
  return pickFiles(await Promise.all(files.map(async (a) => {
    const name = fileName(a.storage_path);
    if (!looksReadable(name, a.mime, a.bytes)) return { id: a.id, name, bytes: null };
    const { data } = await admin.storage.from("project-files").download(a.storage_path!);
    return { id: a.id, name, bytes: data ? Buffer.from(await data.arrayBuffer()) : null };
  })));
}

/** Evidence without anything that looks like a password or key: a file isn't checked for those before it's read. */
const clean = (list: (Evidence & { spot?: Spot })[] | null) => {
  const kept = (list ?? []).filter((e) => !blocks(leaksIn(`${e.location} ${e.summary}`, false))).map((e, i) => ({ ...e, label: `E${i + 1}` }));
  return kept.length ? kept : null;
};

type Seen = { reader: "torch" | "rules"; files: { read: string[]; missed: string[] }; /** Where on their first photo or model each piece of evidence is. */ spots?: Record<string, Spot> };
const seenOf = (row: InterviewRow) => (row.report?.seen as Seen | undefined) ?? null;

/** Read what they shared, and keep what Torch found. The page shows it while the questions are written, so the wait is
 *  Torch's real reading and not a spinner. Reading twice is only done when nothing was kept. */
export async function look(admin: Admin, row: InterviewRow): Promise<{ evidence: Evidence[]; seen: Seen }> {
  const kept = seenOf(row);
  if (kept) { const evidence = await loadEvidence(admin, row.id); if (evidence.length) return { evidence, seen: kept }; }
  const artifacts = await loadArtifacts(admin, row.id);
  const shared = artifacts.map((a) => ({ id: a.id, kind: a.kind, text: a.body || a.link_url || fileName(a.storage_path) }));
  const ids = artifacts.map((a) => a.id);
  const words = artifacts.some((a) => (a.kind === "description" || a.kind === "milestone") && (a.body ?? "").trim());
  // One link can only be read so many times: after that Torch works from their own words, at no cost.
  const { count } = await admin.from("torch_runs").select("id", { count: "exact", head: true }).eq("interview_id", row.id).eq("agent", "reader");
  const spent = (count ?? 0) >= MAX_READS;
  const files = spent ? { open: [], missed: artifacts.filter((a) => a.storage_path && !a.body).map((a) => fileName(a.storage_path)) } : await openFiles(admin, row, artifacts);
  const read = async (user: Parameters<typeof ask>[3], limit?: Parameters<typeof ask>[4]) => {
    const raw = spent ? null : await ask(admin, row, READER, user, limit);
    return raw ? clean(READER.parse(raw, ids)) : null;
  };
  // With their files first, once. If that doesn't work, their words alone. (check/[token] maxDuration covers both.)
  let fromTorch = files.open.length ? await read(withFiles(files.open, READER.user(shared)), { timeout: 50_000, maxRetries: 0, max: 4000 }) : null;
  const looked = fromTorch ? files.open.map((f) => f.name) : [];
  const missed = fromTorch ? files.missed : [...files.open.map((f) => f.name), ...files.missed];
  if (!fromTorch && (words || !files.open.length)) fromTorch = await read(READER.user(shared));
  if (!fromTorch && !words) throw new Unreadable();
  // Where to look is kept beside the evidence, only for the first picture they shared: that's the one on screen.
  const found: (Evidence & { spot?: Spot })[] = fromTorch ?? readEvidence(artifacts);
  const spots = Object.fromEntries(found.flatMap((e) => (e.spot && e.artifact_id === files.open[0]?.id ? [[e.label, e.spot]] : [])));
  const evidence: Evidence[] = found.map(({ label, artifact_id, kind, location, summary }) => ({ label, artifact_id, kind, location, summary }));
  await admin.from("interview_evidence").delete().eq("interview_id", row.id);
  if (evidence.length) {
    const { error } = await admin.from("interview_evidence").insert(evidence.map((e) => ({ interview_id: row.id, ...e })));
    if (error) throw new Error(error.message);
  }
  const seen: Seen = { reader: fromTorch ? "torch" : "rules", files: { read: looked, missed }, spots };
  await admin.from("interviews").update({ report: { ...row.report, seen } }).eq("id", row.id).eq("state", "sent");
  return { evidence, seen };
}

/** Other work this person explained before, on their own account: what it was and what they could explain. Only for their
 *  own talks: one a company asked for starts from what was shared for it, the same as everyone else's. */
async function before(admin: Admin, row: InterviewRow): Promise<string[]> {
  if (row.origin === "invited" || !row.owner_id) return [];
  const { data } = await admin.from("interviews").select("title, described_only, report").eq("owner_id", row.owner_id).eq("state", "reported").neq("id", row.id).eq("described_only", false).order("submitted_at", { ascending: false }).limit(3);
  return ((data ?? []) as { title: string; report: { answers?: { clear: boolean | null; line: string }[] } | null }[])
    .map((i) => `${i.title}: ${(i.report?.answers ?? []).filter((a) => a.clear).map((a) => a.line).join(" ").slice(0, 400)}`);
}

/** Read what they shared, plan three questions, and ask the first. Returns the turns so far. */
export async function begin(admin: Admin, row: InterviewRow, company: string | null): Promise<Turn[]> {
  const existing = await loadTurns(admin, row.id);
  if (existing.length) return existing;
  // Safe to run again after stopping halfway: a plan that was saved is used, and evidence that wasn't is redone.
  if (row.state === "started" && planOf(row).length) return ask1(admin, row, planOf(row), company);
  const { evidence, seen } = await look(admin, row);
  const planRaw = evidence.length ? await ask(admin, row, PLANNER, PLANNER.user(evidence, row.skills, row.title, row.field && row.field !== "other" ? fieldLabel(row.field) : "", await before(admin, row))) : null;
  const plan = (planRaw && PLANNER.parse(planRaw, evidence)) || planQuestions(evidence, row.skills, row.title, row.origin === "invited");
  const noticed = planRaw ? PLANNER.noticed(planRaw) : "";
  const reader = seen.reader === "torch" && planRaw ? "torch" : "rules";
  const { error } = await admin.from("interviews").update({ state: "started", started_at: new Date().toISOString(), report: { plan, reader, files: seen.files, noticed, spots: seen.spots ?? {} } }).eq("id", row.id).in("state", ["sent"]);
  if (error) throw new Error(error.message);
  return ask1(admin, { ...row, report: { ...row.report, noticed } }, plan, company);
}
/** The hello and the first question, saved together: both or neither. */
async function ask1(admin: Admin, row: InterviewRow, plan: Question[], company: string | null): Promise<Turn[]> {
  const { error } = await admin.from("interview_turns").insert([
    { interview_id: row.id, seq: 1, speaker: "torch", kind: "intro", evidence_labels: [], body: introLine(company) },
    { interview_id: row.id, seq: 2, speaker: "torch", kind: "question", evidence_labels: plan[0].evidence, body: line(typeof row.report?.noticed === "string" ? row.report.noticed : "", plan[0].q) },
  ]);
  const turns = await loadTurns(admin, row.id);
  if (error && !turns.length) throw new Error(error.message); // a double press: the other one saved them
  return turns;
}

/** The next planned question, or the close: for when Torch decides a thin-looking answer needs no follow-up. */
function moveOn(plan: Question[], turns: Turn[]) {
  const asked = turns.filter((t) => t.speaker === "torch" && t.kind === "question").length;
  return asked < plan.length ? { kind: "question" as const, body: plan[asked].q, evidence: plan[asked].evidence } : { kind: "closing" as const, body: CLOSING, evidence: [] };
}

/** Save their answer and add Torch's next turn: one follow-up when it helps, the next question, or the close. */
export async function answer(admin: Admin, row: InterviewRow, text: string): Promise<{ turns: Turn[]; done: boolean }> {
  const turns = await loadTurns(admin, row.id);
  // Their answer was saved but Torch's reply wasn't: pick it up from there, with what they already said.
  const saved = turns[turns.length - 1]?.speaker === "person" ? turns[turns.length - 1] : null;
  const last = saved ? turns[turns.length - 2] : turns[turns.length - 1];
  if (!last || last.speaker !== "torch" || last.kind === "closing") return { turns, done: last?.kind === "closing" };
  if (saved) text = saved.body;
  const seq = saved ? saved.seq : turns.length + 1;
  if (!saved) await addTurn(admin, row.id, seq, { speaker: "person", kind: "answer", evidence_labels: [], body: text });
  const now = saved ? turns : [...turns, { seq, speaker: "person" as const, kind: "answer" as const, evidence_labels: [], body: text }];
  const plan = planOf(row);
  const evidence = await loadEvidence(admin, row.id);
  let next = nextTurn(plan, now, evidence);
  // The rules decide when a follow-up is allowed (once per question). Claude hears the answer, asks the follow-up or
  // carries on to the next planned question, which stays the one that's judged (the plan) however it's worded.
  if (claudeRoute() !== "off") {
    const on = moveOn(plan, now), first = last.kind === "question";
    if (first || on.kind === "question") {
      const raw = await ask(admin, row, INTERVIEWER, INTERVIEWER.user(last.body, text, on.kind === "question" ? on.body : "", row.title, !first), { timeout: 20_000, maxRetries: 1, max: 800 });
      const said = raw ? INTERVIEWER.parse(raw) : null;
      if (said && first && said.follow_up) next = { kind: "follow_up", body: line(said.heard, said.ask), evidence: last.evidence_labels };
      else if (said) next = on.kind === "question" ? { ...on, body: line(said.heard, said.ask.length >= 10 && !said.follow_up ? said.ask : on.body) } : on;
    }
  }
  await addTurn(admin, row.id, seq + 1, { speaker: "torch", kind: next.kind, evidence_labels: next.evidence, body: next.kind === "closing" ? CLOSING : next.body });
  return { turns: await loadTurns(admin, row.id), done: next.kind === "closing" };
}

/** Evaluate, enforce, decide, and write the report and receipt. Opens a review when a person should look. */
export async function finish(admin: Admin, row: InterviewRow): Promise<{ result: Result; receipt: Receipt }> {
  const [turns, evidence, artifacts] = await Promise.all([loadTurns(admin, row.id), loadEvidence(admin, row.id), loadArtifacts(admin, row.id)]);
  const plan = planOf(row);
  const shared = artifacts.map((a) => a.body ?? "").join("\n");
  // Two tries, since the result is recorded once. If neither works, nothing is judged: the rules never stand in.
  let fromTorch: Finding[] | null = null;
  for (let i = 0; i < 2 && !fromTorch && claudeRoute() !== "off"; i++) {
    const raw = await ask(admin, row, EVALUATOR, EVALUATOR.user(evidence, turns), { timeout: 33_000, maxRetries: 1 });
    fromTorch = raw ? EVALUATOR.parse(raw, turns.filter((t) => t.speaker === "torch" && t.kind === "question").length) : null;
    if (raw !== null && !fromTorch) await log(admin, row, "evaluator", claudeModel(COPILOT_MODEL), 0, 0, 0, "The reply didn't cover every question once.");
  }
  const { judged, result } = settle(fromTorch, evidence, turns);
  const reader = fromTorch && row.report?.reader === "torch" ? "torch" : "rules";
  const report = buildReport({ result, judged, evidence, described: row.described_only, reader, plan });
  if (row.origin === "invited") report.brief = await writeBrief(admin, row, plan, judged, evidence, turns);
  else report.answers = answersOf(plan, judged);
  let club: string | null = null;
  // Only when the interview is about the club's own result: a line brought along to another one doesn't vouch for it.
  const ms = row.origin === "club" ? artifacts.find((a) => a.kind === "milestone") : undefined;
  if (ms?.body) club = /Verified by (.+)$/m.exec(ms.body)?.[1] ?? null;
  const receipt = buildReceipt({ title: row.title, field: row.field, skills: row.skills, result, judged, evidence, described: row.described_only, origin: row.origin, club, now: new Date() });
  await admin.from("interview_findings").delete().eq("interview_id", row.id); // from a try that was cut off
  if (judged.length) {
    const { error } = await admin.from("interview_findings").insert(judged.map((j) => ({
      interview_id: row.id, kind: j.kind, claim: j.claim.slice(0, 500) || "(empty)", evidence_labels: j.evidence, turn_seqs: j.turns, kept: j.kept, drop_reason: j.drop_reason,
    })));
    if (error) throw new Error(error.message);
  }
  const leakOpen = artifacts.some((a) => (a.leak_flags ?? []).length > 0 && a.leak_decision === "none" && row.described_only);
  const review = result === "not_judged" ? "not_judged" : needsReview(judged, leakOpen);
  if (review) {
    const note = review === "not_judged" ? reviewNote(evaluate(plan, turns, evidence, shared)) : review === "doubt" ? "Torch found both confirmed work and doubts." : "Private-info flags were left as they were.";
    await admin.from("interview_reviews").delete().eq("interview_id", row.id);
    const { error: queued } = await admin.from("interview_reviews").insert({ interview_id: row.id, reason: review, note: leakOpen && review === "not_judged" ? `${note} Private-info flags were left as they were.` : note });
    if (queued) throw new Error(queued.message);
  }
  const { error } = await admin.rpc("record_interview_result", { p_id: row.id, p_result: result, p_report: report, p_receipt: receipt });
  if (error) throw new Error(error.message);
  return { result, receipt };
}

/** The company's two questions. One try, kept short so the whole write-up fits the page's time limit
 *  (check/[token] maxDuration); the plain ones are there if it misses. */
async function writeBrief(admin: Admin, row: InterviewRow, plan: Question[], judged: Judged[], evidence: Evidence[], turns: Turn[]): Promise<Brief> {
  const answers = answersOf(plan, judged);
  const raw = await ask(admin, row, REPORTER, REPORTER.user({ evidence, turns, answers, field: row.field && row.field !== "other" ? fieldLabel(row.field) : "", skills: row.skills ?? [], described: row.described_only }), { timeout: 30_000, maxRetries: 0 });
  const say = (t: string) => withoutCodes(t, evidence, turns);
  const parsed = raw ? REPORTER.parse(raw)?.map((q) => ({ ...q, ask: say(q.ask), why: say(q.why), good: say(q.good), worry: say(q.worry), ...(q.deeper && { deeper: say(q.deeper) }), ...(q.show && { show: say(q.show) }) })) ?? null : null, questions = parsed && checkBrief(parsed, turns);
  if (raw !== null && !questions) await log(admin, row, "reporter", claudeModel(COPILOT_MODEL), 0, 0, 0, parsed ? "The questions broke a rule." : "The reply wasn't two questions.");
  return questions ? { by: "torch", answers, questions } : rulesBrief(answers);
}

export { blocks };
