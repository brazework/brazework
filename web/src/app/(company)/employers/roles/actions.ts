"use server";
import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { mailer } from "@/lib/email";
import { env } from "@/lib/env";
import { friendlyError } from "@/lib/forge";
import { createAdminClient } from "@/lib/supabase/admin";
import { getViewer } from "@/lib/supabase/server";
import type { Mark } from "@/lib/torch/brief";
import { INVITE_DAYS, buildInviteEmail } from "@/lib/torch/copy";

// A company's Torch interviews (Linear BRA-162): roles, invites and outcomes. The database checks every
// rule again (supabase/torch-interviews.sql). Inviting works like a work check: send_role_invite() makes
// the interview unarmed, then the server makes the link, arms it with its sha256 (service role, once) and
// emails it, so the company never holds a link it could answer itself. No email, no invite.

export type FormState = { ok: boolean; message: string; id?: string };
const init: FormState = { ok: false, message: "" };
const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");
const reason = (e: { message?: string; code?: string }) => (e.code === "P0001" || e.code === "42501" || e.code === "23514" ? e.message ?? friendlyError(e) : friendlyError(e));
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createRole(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const skills = str(form.get("skills")).split(/[,\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 5);
  const { data, error } = await supabase.rpc("create_role", { p_org: str(form.get("org")), p_title: str(form.get("title")), p_field: str(form.get("field")), p_skills: skills });
  if (error) return { ok: false, message: error.code === "23514" ? "Pick the field this role is in." : reason(error) };
  revalidatePath("/employers/roles");
  return { ok: true, message: "Role created. Invite your first candidate.", id: data as string };
}

/** From the desk, in one go: the role (one they have, or a new one), then the invite. A role that was made
 *  before the invite failed comes back as `id`, so trying again uses it instead of making a second one. */
export async function inviteFromDesk(_: FormState, form: FormData): Promise<FormState> {
  let role = str(form.get("role"));
  const made = !role;
  if (made) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(str(form.get("email")))) return { ok: false, message: "Add your candidate's email." };
    const r = await createRole(init, form);
    if (!r.ok || !r.id) return r;
    role = r.id;
    form.set("role", role);
  }
  const sent = await sendInvite(init, form);
  return { ...sent, id: role, message: !sent.ok && made ? `Your role is saved. ${sent.message}` : sent.message };
}

export async function closeRole(id: string): Promise<FormState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("close_role", { p_role: id });
  if (error) return { ok: false, message: reason(error) };
  revalidatePath("/employers/roles");
  revalidatePath(`/employers/roles/${id}`);
  return { ok: true, message: "Role closed." };
}

export async function sendInvite(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const roleId = str(form.get("role"));
  const email = str(form.get("email"));
  const at = str(form.get("at")); // when their own interview is; the browser sends it with its time zone worked out
  const mail = mailer();
  const admin = createAdminClient();
  if (!mail.enabled || !admin) return { ok: false, message: "Email isn't available right now, so we can't send the invite. Try again later." };
  const { data: id, error } = await supabase.rpc("send_role_invite", { p_role: roleId, p_email: email });
  if (error || !id) return { ok: false, message: error ? reason(error) : "We couldn't send the invite. Try again in a moment." };
  const withdraw = async () => !(await supabase.rpc("withdraw_role_invite", { p_id: id })).error;
  const token = randomBytes(32).toString("base64url");
  const { error: armError } = await admin.rpc("arm_interview", { p_id: id, p_hash: sha(token) });
  if (armError) { await withdraw(); return { ok: false, message: "We couldn't send the invite. Try again in a moment." }; }
  // The role's name and company for the email (send_role_invite already checked this admin may invite to it).
  const { data: o } = await admin.from("roles").select("title, organizations(name)").eq("id", roleId).maybeSingle();
  const r = o as { title?: string; organizations?: { name?: string } | { name?: string }[] | null } | null;
  const org = Array.isArray(r?.organizations) ? r?.organizations[0] : r?.organizations;
  const title = r?.title ?? "";
  const company = org?.name ?? "";
  const addr = email.trim().toLowerCase();
  const sent = await mail.send({ to: addr, ...buildInviteEmail({ company, role: title, link: `${env.siteUrl}/check/${token}` }) });
  if (!sent.ok) {
    const closed = await withdraw();
    return { ok: false, message: `We couldn't send the email. Check the address and try again.${closed ? "" : " Withdraw it from the list before you send again."}` };
  }
  // The invite is out, so a time that didn't save is said, not undone.
  const late = at ? !(await setInterviewTime(id as string, at)).ok : false;
  revalidatePath(`/employers/roles/${roleId}`);
  revalidatePath("/employers/roles");
  return { ok: true, message: late ? `Sent to ${addr}, but the interview time didn't save. Set it from the brief.` : `Sent to ${addr}. The link works for ${INVITE_DAYS} days.` };
}

export async function withdrawInvite(id: string, roleId: string): Promise<FormState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("withdraw_role_invite", { p_id: id });
  if (error) return { ok: false, message: reason(error) };
  revalidatePath(`/employers/roles/${roleId}`);
  return { ok: true, message: "Withdrawn." };
}

export async function recordOutcome(id: string, outcome: "interviewed" | "hired" | "not_a_fit"): Promise<FormState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("record_interview_outcome", { p_id: id, p_outcome: outcome });
  if (error) return { ok: false, message: reason(error) };
  revalidatePath(`/employers/interviews/${id}`);
  return { ok: true, message: "Saved. Only your team sees this." };
}

/** When the company's own interview with them is. Empty clears it. */
export async function setInterviewTime(id: string, at: string): Promise<FormState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const t = at ? Date.parse(at) : null;
  if (t !== null && Number.isNaN(t)) return { ok: false, message: "Pick a day and a time." };
  const { error } = await supabase.rpc("set_interview_time", { p_id: id, p_at: t === null ? null : new Date(t).toISOString() });
  if (error) return { ok: false, message: reason(error) };
  revalidatePath(`/employers/interviews/${id}`);
  revalidatePath("/employers/roles");
  return { ok: true, message: t === null ? "Time cleared." : "Time saved." };
}

/** How the candidate answered one of the brief's two questions. The company's own note; nobody else reads it. */
export async function markQuestion(id: string, question: number, mark: Mark | "", note: string): Promise<FormState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("mark_brief_question", { p_id: id, p_question: question, p_mark: mark, p_note: note });
  if (error) return { ok: false, message: reason(error) };
  revalidatePath("/employers/roles");
  return { ok: true, message: mark ? "Saved. Only your team sees this." : "Taken back." };
}
