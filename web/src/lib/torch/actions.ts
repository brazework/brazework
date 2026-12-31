"use server";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { mailer } from "@/lib/email";
import { env } from "@/lib/env";
import { friendlyError } from "@/lib/forge";
import { setGoal } from "@/lib/goal-actions";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbFeatures } from "@/lib/db-features";
import { getViewer } from "@/lib/supabase/server";
import { verifyTag } from "@/lib/verify-load";
import { readRepo } from "@/lib/work-check-github";
import { forCandidate } from "./brief";
import { claudeRoute } from "@/lib/claude";
import { Unreadable, answer, begin, finish, loadArtifacts, loadTurns, type InterviewRow, look } from "./engine";
import { fileName, looksReadable } from "./files";
import { cleanGoal, goalAfter, type GoalView } from "./goal-load";
import { forgetGoal, rememberCard, rememberGoal } from "./keep";
import { ENOUGH, LINE_COLS, publicWords, repoFrom, repoWords, type MyLine } from "./member";
import { type Spot, CONSENT_VERSION, blocks, leaksIn, type ArtifactKind, type Receipt, type Report, type Turn } from "./rules";
import { backBy } from "./start";
import { buildReceiptShareEmail } from "./copy";

// Torch interviews, what the browser calls (Linear BRA-161). Two doors into the same interview:
//   { token }  an invited candidate's emailed link: no account; the database keeps only its sha256.
//   { id }     a signed-in person's own interview (self_started or club): only its owner gets in.
// Either way the server checks who it is, then does the work with the service role. Nothing here trusts
// the browser for more than the link or the id, what they share, and what they say.

export type Who = { token: string } | { id: string };
/** What a member can show of one interview (proof_choices in supabase/proof-page.sql). */
export type ProofChoices = { milestone_id: string; title: string; answers: { seq: number; q: string; a: string }[]; shown: number[]; replaces: boolean };
type Fail = { ok: false; message: string; view?: View };
type Ok<T> = { ok: true } & T;

export type ViewArtifact = { id: string; kind: ArtifactKind; label: string; text?: string; leaks: { level: string; text: string; why: string }[]; decision: string; reads: boolean };
export type View = {
  id: string; origin: InterviewRow["origin"]; company: string | null; role_title: string | null; title: string; field: string | null; skills: string[];
  described_only: boolean; state: InterviewRow["state"]; consented: boolean; result: InterviewRow["result"]; artifacts: ViewArtifact[]; turns: Turn[];
  files: { read: string[]; missed: string[] }; // what Torch opened, and what it couldn't
  spot: Spot | null; // where on their work Torch's question is about
  receipt: Partial<Receipt> | null; gaps: string[]; areas: string[]; // once there's a result: the card, and what wasn't clear (brief.ts forCandidate)
  mine: { id: string; title: string }[]; // signed in, adding work: lines on their own Brazework they could bring
  keep: "can" | "kept" | "taken" | null; // an invited candidate's card: can it go in an account, and is it in theirs
  goal: GoalView | null; // what they want this to get them, asked once there's a card; the company never gets it
  until: string; // the last day they can come back to this, for someone with nothing in mind yet
};

const TOKEN = /^[A-Za-z0-9_-]{20,128}$/;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const reason = (e: { message?: string; code?: string }) => (e.code === "P0001" || e.code === "42501" ? e.message ?? friendlyError(e) : friendlyError(e));
const GONE: Fail = { ok: false, message: "This interview isn't open any more." };
const OFF: Fail = { ok: false, message: "Torch interviews aren't available right now. Try again later." };

/** Who is asking, checked: the interview row and, for an invite, the company's name and role. */
async function resolve(who: Who) {
  const admin = createAdminClient();
  if (!admin) return null;
  let id: string;
  let company: string | null = null;
  let role: string | null = null;
  if ("token" in who) {
    if (!TOKEN.test(who.token)) return null;
    const { data } = await admin.rpc("open_interview", { p_hash: sha(who.token) });
    if (!data) return null;
    const o = data as { id: string; company: string; role_title: string };
    id = o.id; company = o.company; role = o.role_title;
  } else {
    const { user } = await getViewer();
    if (!user || !/^[0-9a-f-]{36}$/.test(who.id)) return null;
    const { data } = await admin.from("interviews").select("owner_id").eq("id", who.id).maybeSingle();
    if (!data || data.owner_id !== user.id) return null;
    id = who.id;
  }
  const { data: row } = await admin.from("interviews").select("*").eq("id", id).maybeSingle();
  if (!row || row.state === "withdrawn") return null;
  return { admin, row: row as InterviewRow, company, role };
}

const open = (r: { row: InterviewRow }) => ["sent", "started"].includes(r.row.state) && Date.parse(r.row.expires_at) > Date.now();

async function view(r: NonNullable<Awaited<ReturnType<typeof resolve>>>): Promise<View> {
  const done = r.row.state === "reported";
  const [arts, turns, mine, keep, goal, card] = await Promise.all([
    loadArtifacts(r.admin, r.row.id), loadTurns(r.admin, r.row.id), myLines(r.row), keepState(r.row), goalAfter(r.row),
    done ? r.admin.from("interview_receipts").select("body").eq("interview_id", r.row.id).maybeSingle() : null,
  ]);
  const report = r.row.report as Partial<Report> & { reviewed?: unknown; files?: View["files"]; spots?: Record<string, Spot> };
  const asking = turns.at(-1)?.speaker === "torch" ? turns.at(-1)! : null;
  return {
    mine: mine.map(({ id, title }) => ({ id, title })), keep, goal,
    receipt: (card?.data?.body as Partial<Receipt> | undefined) ?? null,
    ...(done ? forCandidate(report, r.row.origin === "invited") : { gaps: [], areas: [] }),
    until: backBy(r.row.expires_at),
    id: r.row.id, origin: r.row.origin, company: r.company, role_title: r.role, title: r.row.title, field: r.row.field, skills: r.row.skills ?? [],
    described_only: r.row.described_only, state: r.row.state, consented: !!r.row.consented_at, result: r.row.result, turns,
    spot: asking?.evidence_labels.map((l) => report?.spots?.[l]).find(Boolean) ?? null,
    files: { read: report?.files?.read ?? [], missed: report?.files?.missed ?? [] },
    artifacts: arts.map((a) => ({
      id: a.id, kind: a.kind, decision: a.leak_decision, leaks: (a.leak_flags ?? []) as ViewArtifact["leaks"],
      label: a.kind === "link" ? a.link_url ?? "" : a.kind === "file" || a.kind === "photo" ? fileName(a.storage_path) : (a.body ?? "").slice(0, 280),
      reads: !!a.body || (claudeRoute() !== "off" && !r.row.described_only && looksReadable(fileName(a.storage_path), a.mime, a.bytes)),
      ...(a.kind === "description" ? { text: a.body ?? "" } : {}),
    })),
  };
}

/** Lines on the signed-in person's own Brazework that say enough for Torch to ask about, public words only. */
async function myLines(row: InterviewRow): Promise<{ id: string; title: string; body: string }[]> {
  if (row.state !== "sent" || !row.consented_at || row.described_only) return [];
  const { supabase, user } = await getViewer();
  if (!user) return [];
  const { data } = await supabase.from("milestones").select(LINE_COLS).eq("owner_id", user.id).order("achieved_on", { ascending: false }).limit(30);
  return ((data ?? []) as unknown as MyLine[]).flatMap((m) => { const w = publicWords(m); return w && w.body.length >= ENOUGH ? [{ id: m.id, ...w }] : []; }).slice(0, 6);
}

async function keepState(row: InterviewRow): Promise<View["keep"]> {
  if (row.origin !== "invited" || row.state !== "reported" || row.result === "not_confirmed" || !(await dbFeatures()).torchKeep) return null;
  if (!row.candidate_id) return "can";
  return (await getViewer()).user?.id === row.candidate_id ? "kept" : "taken";
}

/** An invited candidate keeps their card: straight into their account when they're signed in, and otherwise
 *  it waits in this browser while they make one (or log in). Returns where to go. */
export async function torchKeep(who: Who, have: boolean): Promise<Ok<{ to: string }> | Fail> {
  const r = "token" in who ? await resolve(who) : null;
  if (!r || !("token" in who)) return GONE;
  const state = await keepState(r.row);
  if (state === "kept") return { ok: true, to: `/work/receipts/${r.row.id}` };
  if (state !== "can") return { ok: false, message: state === "taken" ? "This card is already in an account. Log in to that one to see it." : "Your card isn't ready yet. Try again in a moment." };
  const { supabase, user, profile } = await getViewer();
  if (user && profile) {
    const { data } = await supabase.rpc("claim_card", { p_hash: sha(who.token) });
    return data ? { ok: true, to: `/work/receipts/${data}?kept=1` } : { ok: false, message: "We couldn't save it just now. Try again." };
  }
  await rememberCard(sha(who.token));
  return { ok: true, to: user ? "/onboarding" : have ? "/login?next=/work/receipts/keep" : "/signup?card=1" };
}

/** What they want this to get them. Signed in, it's their goal, set the way the rest of the app sets it, and
 *  shown to others only if they ticked that. Without an account it waits in their own browser. Nothing about
 *  it is written on the interview. */
export async function torchGoal(who: Who, kind: string, target: string, visible: boolean): Promise<{ ok: true } | Fail> {
  const g = cleanGoal(kind, target);
  if (!g.ok) return g;
  const { user, profile } = await getViewer();
  if (user && profile) {
    const r = await setGoal(g.kind, g.target, visible === true);
    if (!r.ok) return { ok: false, message: r.message };
    await forgetGoal();
    return { ok: true };
  }
  const r = "token" in who ? await resolve(who) : null;
  if (!r || !("token" in who) || !(await goalAfter(r.row))) return GONE;
  await rememberGoal(sha(who.token), g);
  return { ok: true };
}

/** They kept the goal they already had: stop offering the one they told Torch. */
export async function torchGoalKeep(): Promise<{ ok: true }> { await forgetGoal(); return { ok: true }; }

/** Take a kept card out of your account. The company keeps its brief. */
export async function torchLeave(id: string): Promise<{ ok: true } | Fail> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("leave_card", { p_id: id });
  return error ? { ok: false, message: reason(error) } : { ok: true };
}

/** The interview as the person sees it. Opening an invite's link marks it opened. */
export async function torchOpen(who: Who): Promise<View | null> {
  const r = await resolve(who);
  return r ? view(r) : null;
}

/** They agree to how Torch works and say what they built (and whether it's described, not uploaded). */
export async function torchConsent(who: Who, title: string, described: boolean): Promise<Ok<{ view: View }> | Fail> {
  const r = await resolve(who);
  if (!r) return GONE;
  if (!open(r)) return GONE;
  const t = title.trim();
  if (t.length < 2 || t.length > 160) return { ok: false, message: "Name what you built, in a few words." };
  const { error } = await r.admin.from("interviews").update({ consented_at: new Date().toISOString(), consent_version: CONSENT_VERSION, title: t, described_only: described }).eq("id", r.row.id).eq("state", "sent");
  if (error) return { ok: false, message: friendlyError(error) };
  return { ok: true, view: await view((await resolve(who))!) };
}

const TEXT = /\.(txt|md|csv|json|ya?ml|py|js|ts|tsx|c|h|cpp|hpp|rs|go|java|m|ino|ipynb|sql|sh|tex|log|xml|html?)$/i;
const IMAGE = /^image\/(png|jpe?g|webp|heic|gif)$/;
const MAX_FILE = 25 * 1024 * 1024;

/** Where the browser puts one file. It goes straight to storage: a photo is often bigger than a page may send. */
export async function torchUploadUrl(who: Who, name: string, size: number): Promise<Ok<{ path: string; token: string }> | Fail> {
  const r = await resolve(who);
  if (!r || !open(r) || r.row.state !== "sent" || !r.row.consented_at) return GONE;
  if (r.row.described_only) return { ok: false, message: "Confidential work is described, not uploaded." };
  if (!(size > 0)) return { ok: false, message: "That file is empty." };
  if (size > MAX_FILE) return { ok: false, message: "Files up to 25 MB." };
  const clean = String(name).replace(/[^\w.\- ]+/g, "_").slice(-120) || "file";
  const { data, error } = await r.admin.storage.from("project-files").createSignedUploadUrl(`torch/${r.row.id}/${randomUUID()}-${clean}`);
  return error || !data ? { ok: false, message: "We couldn't upload that file. Try again." } : { ok: true, path: data.path, token: data.token };
}

/** Add one thing to the interview: a file, a photo, a link, or a written description. */
export async function torchAddArtifact(who: Who, form: FormData): Promise<Ok<{ view: View; flagged: boolean }> | Fail> {
  const r = await resolve(who);
  if (!r) return GONE;
  if (!open(r) || r.row.state !== "sent") return { ok: false, message: "You can add work before Torch starts asking." };
  if (!r.row.consented_at) return { ok: false, message: "Agree to how it works first." };
  const { count } = await r.admin.from("interview_artifacts").select("id", { count: "exact", head: true }).eq("interview_id", r.row.id);
  if ((count ?? 0) >= 8) return { ok: false, message: "That's eight things already. Remove one to add another." };
  const kind = String(form.get("kind") ?? "");
  if (r.row.described_only && kind !== "description") return { ok: false, message: "Confidential work is described, not uploaded." };
  const row: Record<string, unknown> = { interview_id: r.row.id, kind };
  let text = "";
  if (kind === "description") {
    text = String(form.get("body") ?? "").trim();
    if (text.length < 40) return { ok: false, message: "Describe it in a few sentences: what it was, what you decided and why." };
    if (text.length > 8000) return { ok: false, message: "Keep it under 8,000 characters." };
    row.body = text;
  } else if (kind === "link") {
    const url = String(form.get("url") ?? "").trim();
    if (!/^https:\/\/[^\s]{4,590}$/.test(url)) return { ok: false, message: "Paste a link that starts with https://." };
    row.link_url = url;
    text = url;
    // A public GitHub project is read; any other link is kept, unread. If GitHub doesn't answer, or
    // the project has a key in it, the link still goes along, unread.
    const repo = repoFrom(url);
    const words = repo ? await readRepo(repo.owner, repo.repo).then(repoWords, () => "") : "";
    if (words && !blocks(leaksIn(words, false))) row.body = words;
  } else if (kind === "milestone") {
    const line = (await myLines(r.row)).find((m) => m.id === String(form.get("id") ?? ""));
    if (!line) return { ok: false, message: "Pick one of your own lines." };
    const { count: had } = await r.admin.from("interview_artifacts").select("id", { count: "exact", head: true }).eq("interview_id", r.row.id).eq("milestone_id", line.id);
    if (had) return { ok: false, message: "That one's already here." };
    text = line.body;
    row.milestone_id = line.id; row.body = text;
  } else if (kind === "file") {
    // Already in storage (torchUploadUrl). Only a file put there for this interview counts, and storage says how big it is.
    const path = String(form.get("path") ?? "");
    if (!new RegExp(`^torch/${r.row.id}/[0-9a-f-]{36}-[\\w.\\- ]{1,120}$`).test(path)) return { ok: false, message: "Pick a file." };
    const files = r.admin.storage.from("project-files");
    const { data: info } = await files.info(path);
    if (!info?.size) return { ok: false, message: "We couldn't upload that file. Try again." };
    if (info.size > MAX_FILE) { await files.remove([path]); return { ok: false, message: "Files up to 25 MB." }; }
    const type = info.contentType ?? "";
    row.kind = IMAGE.test(type) ? "photo" : "file";
    row.storage_path = path; row.mime = type.slice(0, 120) || null; row.bytes = info.size;
    if (TEXT.test(path) && info.size <= 400_000) {
      const { data: f } = await files.download(path);
      text = ((await f?.text()) ?? "").slice(0, 8000);
      if (text.trim()) row.body = text;
    }
  } else {
    return { ok: false, message: "Add a file, a photo, a link or a description." };
  }
  // Keys and passwords always; confidential work gets the whole private-info check.
  const leaks = leaksIn(text, r.row.described_only);
  row.leak_flags = leaks.slice(0, 20);
  const { error } = await r.admin.from("interview_artifacts").insert(row);
  if (error) return { ok: false, message: friendlyError(error) };
  return { ok: true, view: await view(r), flagged: leaks.length > 0 };
}

/** Taking something out takes the file out of storage too. */
async function dropArtifact(admin: NonNullable<ReturnType<typeof createAdminClient>>, interview: string, id: string) {
  const { data } = await admin.from("interview_artifacts").delete().eq("id", id).eq("interview_id", interview).select("storage_path");
  const paths = (data ?? []).map((d) => d.storage_path as string | null).filter((p): p is string => !!p);
  if (paths.length) await admin.storage.from("project-files").remove(paths);
}

/** Deal with a private-info flag: edit the text, remove the item, or keep it as it is (warnings only). */
export async function torchResolveLeak(who: Who, artifactId: string, decision: "edited" | "removed" | "kept", body = ""): Promise<Ok<{ view: View }> | Fail> {
  const r = await resolve(who);
  if (!r || r.row.state !== "sent") return GONE;
  const { data: a } = await r.admin.from("interview_artifacts").select("id, leak_flags").eq("id", artifactId).eq("interview_id", r.row.id).maybeSingle();
  if (!a) return GONE;
  if (decision === "removed") {
    await dropArtifact(r.admin, r.row.id, a.id);
  } else if (decision === "edited") {
    const text = body.trim();
    if (text.length < 40 || text.length > 8000) return { ok: false, message: "Keep a few sentences, under 8,000 characters." };
    const leaks = leaksIn(text, r.row.described_only);
    if (blocks(leaks)) return { ok: false, message: `Still there: ${leaks.filter((l) => l.level === "block").map((l) => `“${l.text}”`).slice(0, 3).join(", ")}. Take it out to continue.` };
    await r.admin.from("interview_artifacts").update({ body: text, leak_flags: leaks, leak_decision: leaks.length ? "none" : "edited" }).eq("id", a.id);
  } else {
    if (blocks((a.leak_flags ?? []) as never)) return { ok: false, message: "Code, links, file paths and keys can't be kept. Edit or remove it." };
    await r.admin.from("interview_artifacts").update({ leak_decision: "blurred" }).eq("id", a.id);
  }
  return { ok: true, view: await view(r) };
}

export async function torchRemoveArtifact(who: Who, artifactId: string): Promise<Ok<{ view: View }> | Fail> {
  const r = await resolve(who);
  if (!r || r.row.state !== "sent") return GONE;
  await dropArtifact(r.admin, r.row.id, artifactId);
  return { ok: true, view: await view(r) };
}

/** Torch reads what they shared and says what caught its eye, while the questions are still to come. */
export async function torchLook(who: Who): Promise<Ok<{ noticed: { text: string; spot: Spot | null }[] }> | Fail> {
  const r = await resolve(who);
  if (!r || !open(r) || r.row.state !== "sent" || !r.row.consented_at) return GONE;
  const arts = await loadArtifacts(r.admin, r.row.id);
  if (!arts.length || arts.some((a) => blocks((a.leak_flags ?? []) as never) && a.leak_decision === "none")) return GONE; // torchBegin says why
  try {
    const { evidence, seen } = await look(r.admin, r.row);
    // What it saw in the work comes before what it was told. Only what Torch itself read: the plain rules quote the person's own words, which isn't noticing anything.
    return { ok: true, noticed: seen.reader === "torch" ? evidence.map((e) => ({ text: e.summary, spot: seen.spots?.[e.label] ?? null })).sort((a, b) => Number(!!b.spot) - Number(!!a.spot)).slice(0, 4) : [] };
  } catch { return GONE; }
}

/** Torch reads what they shared and asks the first question. */
export async function torchBegin(who: Who): Promise<Ok<{ view: View }> | Fail> {
  const r = await resolve(who);
  if (!r) return GONE;
  if (!open(r)) return GONE;
  if (!r.row.consented_at) return { ok: false, message: "Agree to how it works first." };
  const arts = await loadArtifacts(r.admin, r.row.id);
  if (!arts.length) return { ok: false, message: "Show Torch a photo or file, or tell it about the work in a few sentences." };
  if (arts.some((a) => blocks((a.leak_flags ?? []) as never) && a.leak_decision === "none")) return { ok: false, message: "Deal with the private info Torch flagged first." };
  try {
    await begin(r.admin, r.row, r.company);
  } catch (e) {
    if (e instanceof Unreadable) return { ok: false, message: "Torch couldn't read what you added. Tell it about the work in a few sentences, then try again." };
    console.error("torch begin", r.row.id, e);
    return { ok: false, message: "Torch couldn't start. Try again in a moment." };
  }
  return { ok: true, view: await view((await resolve(who))!) };
}

/** Their answer, then Torch's next turn. */
export async function torchAnswer(who: Who, text: string): Promise<Ok<{ view: View; done: boolean }> | Fail> {
  const r = await resolve(who);
  if (!r) return GONE;
  if (r.row.state !== "started" || !open(r)) return GONE;
  const t = text.trim();
  if (t.length < 10) return { ok: false, message: "Say a little more: a sentence or two." };
  if (t.length > 4000) return { ok: false, message: "Keep it under 4,000 characters." };
  {
    const b = leaksIn(t, r.row.described_only).filter((l) => l.level === "block");
    if (b.length) return { ok: false, message: `That has something private in it (${b.slice(0, 2).map((l) => `“${l.text}”`).join(", ")}). ${b[0].why} Take it out and send again.` };
  }
  try {
    const { done } = await answer(r.admin, r.row, t);
    return { ok: true, done, view: await view(r) };
  } catch (e) {
    console.error("torch answer", r.row.id, e);
    return { ok: false, message: "Something slipped, but nothing is lost. Try again.", view: await view(r) };
  }
}

const CUT_OFF = 200_000; // longer than finish() can take: past this, whoever was writing it is gone

/** Send it: Torch writes the result, the report and the card. Also how the page asks "is it ready?". */
export async function torchSubmit(who: Who): Promise<Ok<{ view: View }> | Fail> {
  const r = await resolve(who);
  if (!r) return GONE;
  if (r.row.state === "reported") return { ok: true, view: await view(r) };
  const now = new Date().toISOString();
  if (r.row.state === "submitted") {
    // Being written, or the server stopped partway. Take it over only once it's surely the second, and
    // only once: the update matches the old time, so two open pages can't both pick it up.
    const at = r.row.submitted_at;
    if (at && Date.now() - Date.parse(at) < CUT_OFF) return { ok: true, view: await view(r) };
    let q = r.admin.from("interviews").update({ submitted_at: now }).eq("id", r.row.id).eq("state", "submitted");
    q = at ? q.eq("submitted_at", at) : q.is("submitted_at", null);
    const { data } = await q.select("id");
    if (!data?.length) return { ok: true, view: await view(r) };
  } else {
    if (!open(r) || r.row.state !== "started") return GONE;
    const turns = await loadTurns(r.admin, r.row.id);
    if (turns[turns.length - 1]?.kind !== "closing") return { ok: false, message: "Answer Torch's questions first." };
    const { data, error } = await r.admin.from("interviews").update({ state: "submitted", submitted_at: now }).eq("id", r.row.id).eq("state", "started").select("id");
    if (error) return { ok: false, message: friendlyError(error) };
    if (!data?.length) return { ok: true, view: await view((await resolve(who))!) }; // pressed twice
  }
  try {
    await finish(r.admin, { ...r.row, state: "submitted" });
  } catch (e) {
    // Back to the Send button with their answers in place, unless the result did get saved.
    console.error("torch finish", r.row.id, e);
    await r.admin.from("interviews").update({ state: "started", submitted_at: null }).eq("id", r.row.id).eq("state", "submitted");
    const again = await resolve(who);
    if (again && again.row.state !== "reported") return { ok: false, message: "Torch couldn't make your card just now. Your answers are saved, so try again.", view: await view(again) };
  }
  return { ok: true, view: await view((await resolve(who))!) };
}

// ---------- A signed-in person's own interviews ----------

export async function torchStartMine(input: { origin: "self_started" | "club"; title: string; field: string; skills: string[]; described: boolean; milestone?: string }): Promise<Ok<{ id: string }> | Fail> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { data, error } = await supabase.rpc("start_my_interview", {
    p_origin: input.origin, p_title: input.title, p_field: input.field, p_skills: input.skills.map((s) => s.trim()).filter(Boolean).slice(0, 4),
    p_described: input.described, p_milestone: input.milestone ?? null,
  });
  if (error || !data) return { ok: false, message: error ? reason(error) : "Couldn't start. Try again." };
  // Starting your own is the consent: you chose to do it, on the page that says how it works.
  const admin = createAdminClient();
  if (!admin) return OFF;
  const set: Record<string, unknown> = { consented_at: new Date().toISOString(), consent_version: CONSENT_VERSION };
  // From a line on your record: Torch reads the line's public words (its headline and the work-safe
  // claim, where the record has them), never the private title only you see.
  if (input.milestone && input.origin === "self_started") {
    const { data: m } = await admin.from("milestones").select("*").eq("id", input.milestone).eq("owner_id", user.id).maybeSingle();
    const line = m as { headline?: string | null; zero_ip_summary?: string | null; detail?: string | null } | null;
    const claim = (line?.zero_ip_summary || line?.detail || "").trim();
    const head = (line?.headline || "").trim();
    if (claim) await admin.from("interview_artifacts").update({ body: [head, claim].filter(Boolean).join("\n").slice(0, 8000) }).eq("interview_id", data).eq("kind", "milestone");
    if (head.length >= 2) set.title = head.slice(0, 160);
    else if (claim) set.title = claim.slice(0, 120);
  }
  await admin.from("interviews").update(set).eq("id", data);
  return { ok: true, id: data as string };
}

/** Share a receipt with one address: a link of its own they can turn off. The link is shown to them too. */
export async function torchShare(id: string, email: string): Promise<Ok<{ link: string; emailed: boolean }> | Fail> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const token = randomBytes(24).toString("base64url");
  const { error } = await supabase.rpc("share_my_receipt", { p_id: id, p_email: email, p_hash: sha(token) });
  if (error) return { ok: false, message: reason(error) };
  const link = `${env.siteUrl}/receipt/${token}`;
  const { data: mine } = await supabase.rpc("my_interview", { p_id: id });
  const m = mine as { title?: string } | null;
  const { data: me } = await supabase.from("profiles").select("name").eq("id", user.id).maybeSingle();
  const mail = mailer();
  const sent = mail.enabled ? await mail.send({ to: email.trim().toLowerCase(), ...buildReceiptShareEmail({ from: (me as { name?: string } | null)?.name || "A Brazework member", title: m?.title ?? "their work", link }) }) : { ok: false };
  return { ok: true, link, emailed: sent.ok };
}

export async function torchRevoke(shareId: string): Promise<{ ok: true } | Fail> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("revoke_receipt_share", { p_share: shareId });
  return error ? { ok: false, message: reason(error) } : { ok: true };
}

/** Show the answers they picked on the signed result's public page (supabase/proof-page.sql), or take them
 *  off with an empty list. The database checks whose they are and that each was explained clearly; this
 *  checks the words, since anyone can read them there. */
export async function torchShowOnProof(id: string, turns: number[]): Promise<Ok<{ milestone: string | null }> | Fail> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  if (turns.length) {
    const { data } = await supabase.rpc("proof_choices", { p_id: id });
    const c = data as ProofChoices | null;
    const leak = (c?.answers ?? []).filter((a) => turns.includes(a.seq)).flatMap((a) => leaksIn(`${a.q}\n${a.a}`, true)).find((l) => l.level === "block");
    if (leak) return { ok: false, message: `One of these has something that shouldn't be public: "${leak.text}". ${leak.why}` };
  }
  const { data, error } = await supabase.rpc("show_on_proof", { p_id: id, p_turns: turns });
  if (error) return { ok: false, message: reason(error) };
  if (data) updateTag(verifyTag(data as string)); // on or off the page at once
  return { ok: true, milestone: (data as string | null) ?? null };
}

export async function torchDelete(id: string): Promise<{ ok: true } | Fail> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const admin = createAdminClient();
  const { data: files } = admin ? await admin.from("interview_artifacts").select("storage_path").eq("interview_id", id).not("storage_path", "is", null) : { data: [] };
  const { data: shown } = admin ? await admin.from("proof_answers").select("milestone_id").eq("interview_id", id) : { data: [] };
  const { error } = await supabase.rpc("delete_my_interview", { p_id: id });
  if (error) return { ok: false, message: reason(error) };
  for (const s of (shown ?? []) as { milestone_id: string }[]) updateTag(verifyTag(s.milestone_id));
  const paths = ((files ?? []) as { storage_path: string }[]).map((f) => f.storage_path);
  if (admin && paths.length) await admin.storage.from("project-files").remove(paths);
  return { ok: true };
}

export async function torchAppeal(id: string, note: string): Promise<{ ok: true } | Fail> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("appeal_my_interview", { p_id: id, p_note: note });
  return error ? { ok: false, message: reason(error) } : { ok: true };
}
