import { createHash, randomBytes } from "node:crypto";
import { mailer } from "@/lib/email";
import { env } from "@/lib/env";
import { friendlyError } from "@/lib/forge";
import { createAdminClient } from "@/lib/supabase/admin";
import type { getViewer } from "@/lib/supabase/server";
import { buildVouchEmail, type Relationship } from "@/lib/vouch-email";

// Asking a person who saw the work to sign one of the member's milestones (supabase/vouches.sql):
// the member's request makes the ask unarmed (supabase/vouch-links.sql, Linear BRA-58); then the
// server makes the link, arms the ask with its sha256 (arm_class_ask, service role only), emails the
// link, and closes the ask if the email never went out. Shared by the web's requestVouch
// (lib/vouches.ts, signed in by cookie) and the iPhone app's /api/signatures (signed in by its access
// token). The raw token exists only here and in the email: the member never sees the link, and nothing
// the member passes to the database can become one (they could sign their own work with it).

export type VouchState = { ok: boolean; message: string };
type Viewer = Pick<Awaited<ReturnType<typeof getViewer>>, "supabase" | "user">;

const reason = (e: { message?: string; code?: string }) => (e.code === "P0001" ? e.message ?? friendlyError(e) : friendlyError(e));
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** Arms a member's ask with a fresh link (service role only) and returns the link's token, or null if
 *  it can't be armed. Shared with the AI tools' ask (app/api/mcp/route.ts). */
export async function armVouch(admin: Admin, id: number | string): Promise<string | null> {
  const token = randomBytes(32).toString("base64url");
  const { data, error } = await admin.rpc("arm_class_ask", { p_kind: "vouch", p_id: Number(id), p_hash: hash(token) });
  return !error && data === true ? token : null;
}
// What request_vouch still requires: a well-formed hash. It opens nothing (arming replaces it).
const placeholder = () => hash(randomBytes(32).toString("base64url"));

export async function askToVouch({ supabase, user }: Viewer, milestoneId: string, email: string, relationship: Relationship): Promise<VouchState> {
  if (!user) return { ok: false, message: "Log in again." };
  const mail = mailer();
  const admin = createAdminClient();
  if (!mail.enabled || !admin) return { ok: false, message: "Email isn't available right now, so we can't send the ask. Try again later." };

  const { data: id, error } = await supabase.rpc("request_vouch", { p_milestone: milestoneId, p_email: email, p_relationship: relationship, p_token_hash: placeholder() });
  if (error) return { ok: false, message: error.code === "42501" ? "You can only ask about your own milestones." : reason(error) };
  const withdraw = () => admin.from("milestone_vouches").update({ state: "withdrawn" }).eq("id", id);
  const token = await armVouch(admin, id as number);
  if (!token) { await withdraw(); return { ok: false, message: "We couldn't send the ask. Try again in a moment." }; }

  const [{ data: me }, { data: m }] = await Promise.all([
    supabase.from("profiles").select("first_name, last_name").eq("id", user.id).maybeSingle(),
    supabase.from("milestones").select("title, project_id, detail, achieved_on, evidence, evidence_items").eq("id", milestoneId).maybeSingle(),
  ]);
  const { data: project } = m ? await supabase.from("projects").select("title, community:communities(name, course)").eq("id", m.project_id).maybeSingle() : { data: null };
  // What the signer sees before they click (BRA-53): the class or club, the date, the details, the evidence.
  const place = (project as { community?: { name?: string; course?: string | null } | null } | null)?.community;
  const items = ((m as { evidence_items?: { url?: string }[] | null } | null)?.evidence_items ?? []).map((e) => e?.url ?? "").filter(Boolean);
  const sent = await mail.send({
    to: email,
    ...buildVouchEmail({
      member: `${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim(), title: m?.title ?? "A milestone", project: project?.title ?? "",
      relationship, link: `${env.siteUrl}/vouch/${token}`,
      where: place?.course || place?.name?.split("·")[0].trim() || undefined, date: m?.achieved_on ?? undefined,
      detail: m?.detail || undefined, evidence: [...new Set([m?.evidence ?? "", ...items])].filter(Boolean),
    }),
  });
  if (!sent.ok) {
    // Nobody can answer an ask whose email never went out: close it so it doesn't hold a slot.
    await withdraw();
    return { ok: false, message: "We couldn't send the email. Check the address and try again." };
  }
  return { ok: true, message: `Asked. We emailed ${email}; you'll be notified when they answer.` };
}

// A project sign-off (Linear FIX-227): several results on one project, one person, ONE email. Each
// result gets its own ask (and its own armed token) exactly as above, so every rule holds per result; the
// email carries the first link, and the signer's page lists the others to the same address
// (supabase/signer-tools.sql), where they answer each one. They only sign what they saw.
export async function askProjectSignoff({ supabase, user }: Viewer, projectId: string, milestoneIds: string[], email: string, relationship: Relationship): Promise<VouchState & { asked?: number }> {
  if (!user) return { ok: false, message: "Log in again." };
  const ids = [...new Set(milestoneIds)].slice(0, 5);
  if (ids.length < 2) return { ok: false, message: "Pick at least two results for a sign-off, or ask about one on its own." };
  const mail = mailer();
  const admin = createAdminClient();
  if (!mail.enabled || !admin) return { ok: false, message: "Email isn't available right now, so we can't send the ask. Try again later." };
  const [{ data: me }, { data: project }, { data: rows }] = await Promise.all([
    supabase.from("profiles").select("first_name, last_name").eq("id", user.id).maybeSingle(),
    supabase.from("projects").select("title").eq("id", projectId).eq("owner_id", user.id).maybeSingle(),
    supabase.from("milestones").select("id, title").eq("project_id", projectId).eq("owner_id", user.id).in("id", ids),
  ]);
  if (!project) return { ok: false, message: "Only the project's owner can ask for a sign-off." };
  const titles = new Map(((rows ?? []) as { id: string; title: string }[]).map((r) => [r.id, r.title]));
  const made: { id: string; token: string; title: string }[] = [];
  // Nothing half-sent: on any failure, withdraw what was made (and the ask that failed), then say why.
  const withdraw = (more: (string | number)[] = []) => admin.from("milestone_vouches").update({ state: "withdrawn" }).in("id", [...made.map((m) => m.id), ...more.map(String)]);
  for (const id of ids) {
    if (!titles.has(id)) continue;
    const { data: vid, error } = await supabase.rpc("request_vouch", { p_milestone: id, p_email: email, p_relationship: relationship, p_token_hash: placeholder() });
    if (error) {
      if (made.length) await withdraw();
      return { ok: false, message: error.code === "42501" ? "You can only ask about your own milestones." : reason(error) };
    }
    const token = await armVouch(admin, vid as number);
    if (!token) { await withdraw([vid as number]); return { ok: false, message: "We couldn't send the ask. Try again in a moment." }; }
    made.push({ id: String(vid), token, title: titles.get(id)! });
  }
  if (made.length < 2) return { ok: false, message: "Pick at least two of your own results on this project." };
  const sent = await mail.send({
    to: email,
    ...buildVouchEmail({
      member: `${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim(),
      title: `${made[0].title}" and ${made.length - 1} more result${made.length - 1 === 1 ? "" : "s"} on "${project.title}`,
      project: "", relationship, link: `${env.siteUrl}/vouch/${made[0].token}`,
    }),
  });
  if (!sent.ok) {
    await withdraw();
    return { ok: false, message: "We couldn't send the email. Check the address and try again." };
  }
  return { ok: true, asked: made.length, message: `Asked. We emailed ${email} once about ${made.length} results; they sign each one they saw.` };
}

