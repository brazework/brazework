"use server";
import { revalidatePath } from "next/cache";
import { createRole, sendInvite } from "@/app/(company)/employers/roles/actions";
import { friendlyError } from "@/lib/forge";
import { NEEDS_FORMAT, NEEDS_SYSTEM, READ_FORMAT, READ_SYSTEM, needsPrompt, parseNeeds, parseReading, readPrompt, readingPrint, type Need, type Person } from "@/lib/matching";
import { skillsIn } from "@/lib/outside";
import { HIRE } from "@/lib/pricing";
import { getViewer } from "@/lib/supabase/server";
import { torchCompany } from "@/app/(company)/employers/roles/company";
import { askTorchJson } from "@/lib/torch-json";

// Company matching's buttons (supabase/matches.sql, which checks every rule again).
type Done = { ok: boolean; message: string; id?: string };
const PAGE = "/employers/matches";
const said = (e: { code?: string; message?: string }) => (e.code === "P0001" || e.code === "42501" ? e.message ?? friendlyError(e) : friendlyError(e));
const end = (error: { code?: string; message?: string } | null, path = PAGE): Done => { if (error) return { ok: false, message: said(error) }; revalidatePath(path); return { ok: true, message: "" }; };

/** What the company typed, as a title and needs it can change before anyone is looked for. */
export async function draftNeeds(working: string): Promise<{ title: string; needs: string[] }> {
  const { company } = await torchCompany(), text = String(working).trim().slice(0, 1200);
  const none = { title: "", needs: skillsIn(text).slice(0, 5) };
  if (!company || text.length < 20) return none;
  return parseNeeds(await askTorchJson({ system: NEEDS_SYSTEM, user: needsPrompt(text), format: NEEDS_FORMAT, max: 1500 })) ?? none;
}
export async function createNeed(x: { title: string; working: string; field: string; needs: string[]; place: string }): Promise<Done> {
  const { viewer, company } = await torchCompany();
  if (!company) return { ok: false, message: "Set up your company first." };
  const { data, error } = await viewer.supabase.rpc("create_need", { p_org: company.id, p_title: String(x.title), p_working: String(x.working), p_field: String(x.field), p_needs: x.needs.map(String).slice(0, 6), p_place: String(x.place) });
  return { ...end(error), id: (data as string | null) ?? undefined };
}
export async function closeNeed(id: string): Promise<Done> {
  return end((await (await getViewer()).supabase.rpc("close_need", { p_need: id })).error);
}
/** Has Torch read the signed work against one need, and keeps it. False when nothing changed or it couldn't. */
export async function readNeed(id: string): Promise<boolean> {
  const { viewer: { supabase }, company } = await torchCompany();
  if (!company) return false;
  const [{ data: needs }, { data: pool }] = await Promise.all([supabase.rpc("org_needs", { p_org: company.id }), supabase.rpc("match_pool", { p_need: id })]);
  const need = ((needs ?? []) as Need[]).find((n) => n.id === id), people = (pool ?? []) as Person[];
  if (!need || !people.length) return false;
  const print = readingPrint(need.needs, people);
  if (need.fingerprint === print || !(await supabase.rpc("take_need_reading", { p_need: id })).data) return false;
  const reading = parseReading(await askTorchJson({ system: READ_SYSTEM, user: readPrompt(need, people), format: READ_FORMAT, max: 8000, timeout: 60_000 }), need.needs, people);
  if (!reading) return false;
  return !(await supabase.rpc("save_need_reading", { p_need: id, p_fingerprint: print, p_reading: reading })).error;
}
export async function askPerson(need: string, uid: string, note: string, results: string[]): Promise<Done> {
  return end((await (await getViewer()).supabase.rpc("ask_match", { p_need: need, p_uid: uid, p_note: String(note), p_results: results.map(String).slice(0, 6) })).error);
}
/** Sends Torch's questions to someone who said yes, so their brief is ready before the call. */
export async function sendQuestions(needId: string, uid: string): Promise<Done> {
  const { viewer: { supabase }, company } = await torchCompany();
  if (!company) return { ok: false, message: "Set up your company first." };
  const [{ data: needs }, { data: email }, { data: roles }] = await Promise.all([supabase.rpc("org_needs", { p_org: company.id }), supabase.rpc("match_email", { p_need: needId, p_uid: uid }), supabase.rpc("org_roles", { p_org: company.id })]);
  const need = ((needs ?? []) as Need[]).find((n) => n.id === needId);
  if (!need || typeof email !== "string") return { ok: false, message: "They haven't said yes to this one." };
  const form = new FormData();
  let role = ((roles ?? []) as { id: string; title: string; state: string }[]).find((r) => r.state === "open" && r.title === need.title)?.id;
  if (!role) {
    form.set("org", company.id); form.set("title", need.title); form.set("field", need.field); form.set("skills", need.needs.slice(0, 4).map((n) => n.replace(/,/g, " ")).join(","));
    const made = await createRole({ ok: false, message: "" }, form);
    if (!made.ok || !made.id) return made;
    role = made.id;
  }
  form.set("role", role); form.set("email", email);
  const sent = await sendInvite({ ok: false, message: "" }, form);
  revalidatePath(PAGE);
  return sent.ok ? { ok: true, message: "Sent. Their brief shows up under Briefs when they've answered." } : sent;
}

// The person's side.
export async function setFindable(on: boolean): Promise<Done> {
  return end((await (await getViewer()).supabase.rpc("set_findable", { p_on: !!on })).error, "/opportunities");
}
export async function answerMatch(id: string, yes: boolean): Promise<Done> {
  const { data, error } = await (await getViewer()).supabase.rpc("answer_match", { p_id: id, p_yes: !!yes });
  revalidatePath("/messages");
  return { ...end(error, "/opportunities"), id: (data as string | null) ?? undefined };
}

/** The company's yes to the hiring fee, once, with the two amounts that were on the page. Nothing is charged. */
export async function agreeHireTerms(role: string, first: number, experienced: number): Promise<Done> {
  const { viewer, company } = await torchCompany();
  if (!company) return { ok: false, message: "Set up your company first." };
  const r = end((await viewer.supabase.rpc("agree_hire_terms", { p_org: company.id, p_role: String(role), p_first: Number(first), p_experienced: Number(experienced) })).error);
  revalidatePath("/org");
  return r;
}
/** Which of the two agreed amounts a hire is. */
export async function setHireLevel(id: string, level: string): Promise<Done> {
  return end((await (await getViewer()).supabase.rpc("set_hire_level", { p_id: id, p_level: String(level) })).error, "/org");
}
/** A Brazework admin sets the two amounts. They stay inside the range the public pages show. */
export async function setHireFees(first: number, experienced: number): Promise<Done> {
  const ok = [first, experienced].every((n) => Number.isInteger(n) && n >= HIRE.from && n <= HIRE.to);
  if (!ok) return { ok: false, message: `The pricing page says ${HIRE.line}, so both amounts stay inside that.` };
  return end((await (await getViewer()).supabase.rpc("set_hire_fees", { p_first: first, p_experienced: experienced })).error, "/admin");
}

/** A Brazework admin marks where a hire's fee stands. Nothing is charged from here. */
export async function setHireState(id: string, state: string): Promise<Done> {
  return end((await (await getViewer()).supabase.rpc("set_hire_state", { p_id: id, p_state: state })).error, "/admin");
}
