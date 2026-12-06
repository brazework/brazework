import { createHash, randomBytes } from "node:crypto";
import { buildClassPlanEmail, buildClassResultEmail } from "@/lib/class-signoff-email";
import { mailer } from "@/lib/email";
import { env } from "@/lib/env";
import { friendlyError } from "@/lib/forge";
import { createAdminClient } from "@/lib/supabase/admin";
import type { getViewer } from "@/lib/supabase/server";
import type { VouchState } from "@/lib/vouch-ask";

// A class project's professor signs it at the start (the team's plan) and at the end (the result)
// (supabase/class-signoffs.sql, Linear BRA-9). As for any ask to sign (lib/vouch-ask.ts): make the link,
// keep only its sha256 in the database, email the link, and close the ask if the email never went out.
// Unlike any other ask, nothing the team sends becomes a link or an address: the member's request makes
// the ask unarmed and addressed to the class's professor; then the server, with the service role, arms
// it with the hash of the link it made (arm_class_ask) and learns the professor's address to email it.
// The raw link exists only here and in the email.

type Viewer = Pick<Awaited<ReturnType<typeof getViewer>>, "supabase" | "user">;
const reason = (e: { message?: string; code?: string }) => (e.code === "P0001" || e.code === "42501" ? e.message ?? friendlyError(e) : friendlyError(e));
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const name = (p: { first_name?: string | null; last_name?: string | null } | null) => `${p?.first_name ?? ""} ${p?.last_name ?? ""}`.trim();

type Recipient = { email: string | null; professor: string; class_name: string; course: string };
type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** Arms one ask with a fresh link (service role only) and returns the link's token, or null if it can't be armed. */
async function arm(admin: Admin, kind: "plan" | "result", id: number | string): Promise<string | null> {
  const token = randomBytes(32).toString("base64url");
  const { data, error } = await admin.rpc("arm_class_ask", { p_kind: kind, p_id: Number(id), p_hash: hash(token) });
  return !error && data === true ? token : null;
}
async function recipient(projectId: string): Promise<Recipient | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.rpc("class_ask_recipient", { p_project: projectId });
  const r = ((data ?? []) as Recipient[])[0];
  return r?.email ? r : null;
}

/** At the start: ask the professor to sign the plan (what the team will build). */
export async function askClassPlan({ supabase, user }: Viewer, projectId: string, plan: string): Promise<VouchState> {
  if (!user) return { ok: false, message: "Log in again." };
  const mail = mailer();
  const admin = createAdminClient();
  if (!mail.enabled || !admin) return { ok: false, message: "Email isn't available right now, so we can't send the ask. Try again later." };
  const { data: id, error } = await supabase.rpc("request_class_plan", { p_project: projectId, p_plan: plan });
  if (error) return { ok: false, message: reason(error) };
  const withdraw = () => admin.from("class_plans").update({ state: "withdrawn" }).eq("id", id);
  const [to, { data: me }, { data: project }] = await Promise.all([
    recipient(projectId),
    supabase.from("profiles").select("first_name, last_name").eq("id", user.id).maybeSingle(),
    supabase.from("projects").select("title").eq("id", projectId).maybeSingle(),
  ]);
  if (!to) { await withdraw(); return { ok: false, message: "We couldn't reach your professor by email. Try again later." }; }
  const token = await arm(admin, "plan", id as number);
  if (!token) { await withdraw(); return { ok: false, message: "We couldn't send the ask. Try again in a moment." }; }
  const sent = await mail.send({ to: to.email!, ...buildClassPlanEmail({ member: name(me), project: project?.title ?? "Your class project", className: to.class_name, link: `${env.siteUrl}/plan/${token}` }) });
  if (!sent.ok) { await withdraw(); return { ok: false, message: "We couldn't send the email. Try again in a moment." }; }
  return { ok: true, message: `Asked. We emailed ${to.professor || "your professor"}; you'll be notified when they answer.` };
}

/**
 * At the end: ask the professor to sign the result, one to five of your results on the class project,
 * in ONE email. Each result gets its own ask and token (request_class_result, which is request_vouch with
 * every rule it has), the email carries the first link, and the signing page lists the others to the same
 * address (supabase/signer-tools.sql), where the professor answers each one they saw.
 */
// What the email shows of the first result before its button (BRA-53).
const factsOf = (r?: { detail?: string | null; achieved_on?: string | null; evidence?: string | null; evidence_items?: { url?: string }[] | null }) =>
  r ? { date: r.achieved_on ?? undefined, detail: r.detail || undefined, evidence: [r.evidence ?? "", ...(r.evidence_items ?? []).map((e) => e?.url ?? "")].filter(Boolean) } : undefined;

export async function askClassResults({ supabase, user }: Viewer, projectId: string, milestoneIds: string[]): Promise<VouchState & { asked?: number }> {
  if (!user) return { ok: false, message: "Log in again." };
  const ids = [...new Set(milestoneIds)].slice(0, 5);
  if (!ids.length) return { ok: false, message: "Pick at least one result for them to sign." };
  const mail = mailer();
  const admin = createAdminClient();
  if (!mail.enabled || !admin) return { ok: false, message: "Email isn't available right now, so we can't send the ask. Try again later." };
  const [{ data: me }, { data: project }, { data: rows }] = await Promise.all([
    supabase.from("profiles").select("first_name, last_name").eq("id", user.id).maybeSingle(),
    supabase.from("projects").select("title").eq("id", projectId).maybeSingle(),
    supabase.from("milestones").select("id, title, detail, achieved_on, evidence, evidence_items").eq("project_id", projectId).eq("owner_id", user.id).in("id", ids),
  ]);
  if (!project) return { ok: false, message: "That project isn't available." };
  type Row = { id: string; title: string; detail?: string | null; achieved_on?: string | null; evidence?: string | null; evidence_items?: { url?: string }[] | null };
  const byId = new Map(((rows ?? []) as Row[]).map((r) => [r.id, r]));
  const titles = new Map([...byId].map(([id, r]) => [id, r.title]));
  const made: { id: string; token: string; title: string }[] = [];
  const withdraw = async () => { if (made.length) await admin.from("milestone_vouches").update({ state: "withdrawn" }).in("id", made.map((m) => m.id)); };
  for (const id of ids) {
    if (!titles.has(id)) continue;
    const { data: vid, error } = await supabase.rpc("request_class_result", { p_milestone: id });
    if (error) { await withdraw(); return { ok: false, message: reason(error) }; }
    made.push({ id: String(vid), token: "", title: titles.get(id)! });
    // Armed with its own link; only the first link goes in the email, the rest open from its page.
    const token = await arm(admin, "result", vid as number);
    if (!token) { await withdraw(); return { ok: false, message: "We couldn't send the ask. Try again in a moment." }; }
    made[made.length - 1].token = token;
  }
  if (!made.length) return { ok: false, message: "Pick your own results on this project." };
  const to = await recipient(projectId);
  if (!to) { await withdraw(); return { ok: false, message: "We couldn't reach your professor by email. Try again later." }; }
  const sent = await mail.send({
    to: to.email!,
    ...buildClassResultEmail({ member: name(me), project: project.title, className: to.class_name, first: made[0].title, count: made.length, link: `${env.siteUrl}/vouch/${made[0].token}`, facts: factsOf(byId.get(ids.find((i) => titles.has(i))!)) }),
  });
  if (!sent.ok) { await withdraw(); return { ok: false, message: "We couldn't send the email. Try again in a moment." }; }
  const who = to.professor || "your professor";
  return { ok: true, asked: made.length, message: made.length === 1 ? `Asked. We emailed ${who}; you'll be notified when they sign.` : `Asked. We emailed ${who} once about ${made.length} results; they sign each one they saw.` };
}
