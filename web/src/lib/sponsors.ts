"use server";
import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mailer } from "@/lib/email";
import { env } from "@/lib/env";
import { friendlyError } from "@/lib/forge";
import { buildSponsorNoteToTeam, buildSponsorWelcome, buildTeamReplyToSponsor } from "@/lib/sponsor-email";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient, getViewer } from "@/lib/supabase/server";

// Capstone sponsors (supabase/capstone-sponsors.sql, Linear BRA-32). The database decides who may name
// a sponsor and what an address needs; these actions save it, send each new address a welcome with its
// own follow link, and back the signed-out follow page (/sponsor/<token>). A raw link token exists only
// here and in the email: the database keeps its sha256.

export type SponsorState = { ok: boolean; message: string };
const reason = (e: { message?: string; code?: string }) => (e.code === "P0001" || e.code === "42501" ? e.message ?? friendlyError(e) : friendlyError(e));
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

const input = z.object({
  projectId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  company: z.string().trim().max(80, "Keep the company's name under 80 characters."),
  emails: z.array(z.string().trim().toLowerCase().max(254)).max(5, "Up to 5 sponsor emails a project."),
});

/** Name (or change, or remove) a class project's sponsor. New addresses get a welcome email. */
export async function setProjectSponsor(projectId: string, company: string, emails: string[]): Promise<SponsorState> {
  const v = input.safeParse({ projectId, company, emails: emails.filter((e) => e.trim()) });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Check the form." };
  const bad = v.data.emails.find((e) => !z.email().safeParse(e).success);
  if (bad) return { ok: false, message: `${bad} isn't an email address.` };
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };

  const { data, error } = await supabase.rpc("set_project_sponsor", { p_project: v.data.projectId, p_company: v.data.company, p_emails: v.data.emails });
  if (error) return { ok: false, message: reason(error) };
  const saved = data as { company: string; added: { id: number; email: string }[] };
  revalidatePath(`/projects/${v.data.projectId}`);
  if (!saved.company) return { ok: true, message: "Sponsor removed. They won't get any more emails about this project." };
  if (!saved.added.length) return { ok: true, message: "Saved." };

  // A welcome to each new address, with its own follow link (made by the server, as a sign link is).
  const mail = mailer();
  const admin = createAdminClient();
  if (!mail.enabled || !admin) return { ok: true, message: `Saved. ${saved.company}'s people will get an email when the team logs or signs a milestone.` };
  type Person = { first_name: string; last_name: string } | null;
  const [{ data: me }, { data: p }, { data: members }] = await Promise.all([
    supabase.from("profiles").select("first_name, last_name").eq("id", user.id).maybeSingle(),
    supabase.from("projects").select("title, owner:profiles!projects_owner_id_fkey(first_name, last_name), communities(name, term)").eq("id", v.data.projectId).maybeSingle(),
    supabase.from("project_members").select("role, profiles(first_name, last_name)").eq("project_id", v.data.projectId).neq("role", "viewer").limit(12),
  ]);
  const proj = p as unknown as { title: string; owner: Person; communities: { name: string; term: string } | null } | null;
  const cls = proj?.communities;
  const name = (x: Person) => `${x?.first_name ?? ""} ${x?.last_name ?? ""}`.trim();
  const team = [proj?.owner ?? null, ...((members ?? []) as unknown as { profiles: Person }[]).map((m) => m.profiles)].map(name).filter((n, i, a) => n && a.indexOf(n) === i).join(", ");
  let sent = 0;
  for (const c of saved.added) {
    const token = randomBytes(32).toString("base64url");
    const { data: made } = await admin.rpc("add_sponsor_link", { p_contact: c.id, p_link_hash: hash(token) });
    if (made !== true) continue;
    const res = await mail.send({
      to: c.email,
      ...buildSponsorWelcome({
        company: saved.company, project: proj?.title ?? "A capstone project", cls: cls?.name ?? "", term: cls?.term ?? "",
        team, addedBy: `${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim(),
        follow: `${env.siteUrl}/sponsor/${token}`,
      }),
    });
    if (res.ok) sent++;
  }
  return { ok: true, message: sent === saved.added.length
    ? `Saved. We emailed ${sent === 1 ? saved.added[0].email : `${sent} people`} at ${saved.company} so they can follow the team.`
    : `Saved, but ${saved.added.length - sent} welcome email${saved.added.length - sent === 1 ? "" : "s"} didn't go out. They'll still hear when the team logs a milestone.` };
}

// ---------- The follow page, signed out ----------
export type SponsorFollow = {
  company: string; email: string; following: boolean; expires_at: string; project: string; summary: string; class: string; term: string; school: string;
  team: { name: string; headline: string }[];
  milestones: { title: string; on: string | null; state: "signed" | "waiting"; by: string; signed_by: string | null; you_signed: boolean }[];
  can_write: boolean; messages: SponsorMessage[];
};
/** One message between the sponsor and the team (never an email address). */
export type SponsorMessage = { id: number; from_sponsor: boolean; name: string; company: string | null; body: string; at: string };

/** What a follow link shows (null when it isn't a live link). */
export async function sponsorFollow(token: string): Promise<SponsorFollow | null> {
  if (!TOKEN.test(token)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sponsor_follow", { p_hash: hash(token) });
  return error ? null : ((data ?? null) as SponsorFollow | null);
}

/** Stop or restart the emails, from the follow page. */
export async function setSponsorEmails(token: string, on: boolean): Promise<SponsorState> {
  if (!TOKEN.test(token)) return { ok: false, message: "That link isn't valid any more." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_sponsor_emails", { p_hash: hash(token), p_on: on });
  if (error) return { ok: false, message: reason(error) };
  return { ok: true, message: on ? "You'll get the team's emails again." : "Done. You won't get any more emails about this project." };
}

// ---------- Talk to this team (capstone-sponsors.sql, section 4b) ----------
type Recipient = { contact_id: number | null; email: string; first_name: string; from_sponsor: boolean; author: string; company: string | null; project_id: string; project: string; body: string };
const note = z.object({ name: z.string().trim().min(2, "Add your name, so the team knows who wrote.").max(80), body: z.string().trim().min(10, "Write a short message: at least a sentence.").max(1000, "Keep it under 1,000 characters.") });

/** The sponsor writes to the team from their follow link. Each student on the team gets an email; the
 * team and the class's faculty are notified in Brazework (the database does that part). */
export async function writeToTeam(token: string, name: string, body: string): Promise<SponsorState> {
  if (!TOKEN.test(token)) return { ok: false, message: "That link isn't valid any more." };
  const v = note.safeParse({ name, body });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Check the form." };
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("sponsor_write", { p_hash: hash(token), p_name: v.data.name, p_body: v.data.body });
  if (error) return { ok: false, message: reason(error) };
  const mail = mailer();
  const admin = createAdminClient();
  if (mail.enabled && admin) {
    const { data } = await admin.rpc("sponsor_message_recipients", { p_message: id });
    for (const r of (data ?? []) as Recipient[]) {
      await mail.send({ to: r.email, ...buildSponsorNoteToTeam({ sponsor: r.author, company: r.company ?? "Your sponsor", project: r.project, body: r.body, first: r.first_name, link: `${env.siteUrl}/projects/${r.project_id}#sponsor` }) });
    }
  }
  revalidatePath(`/sponsor/${token}`);
  return { ok: true, message: "Sent. The team and their professor see it in Brazework, and the students get an email. Their replies come to this address." };
}

/** Someone on the team (or the class's faculty) replies; Brazework emails each sponsor address, with a
 * fresh follow link to write back. Nobody's address goes to the sponsor. */
export async function replyToSponsor(projectId: string, body: string): Promise<SponsorState> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(projectId)) return { ok: false, message: "Check the project." };
  const text = body.trim();
  if (text.length < 2 || text.length > 1000) return { ok: false, message: "Write a reply of up to 1,000 characters." };
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { data: id, error } = await supabase.rpc("reply_to_sponsor", { p_project: projectId, p_body: text });
  if (error) return { ok: false, message: reason(error) };
  const mail = mailer();
  const admin = createAdminClient();
  let sent = 0;
  if (mail.enabled && admin) {
    const { data } = await admin.rpc("sponsor_message_recipients", { p_message: id });
    for (const r of (data ?? []) as Recipient[]) {
      if (!r.contact_id) continue;
      const token = randomBytes(32).toString("base64url");
      const { data: made } = await admin.rpc("add_sponsor_link", { p_contact: r.contact_id, p_link_hash: hash(token) });
      if (made !== true) continue;
      const res = await mail.send({ to: r.email, ...buildTeamReplyToSponsor({ author: r.author, company: r.company ?? "your company", project: r.project, body: r.body, follow: `${env.siteUrl}/sponsor/${token}` }) });
      if (res.ok) sent++;
    }
  }
  revalidatePath(`/projects/${projectId}`);
  return { ok: true, message: sent ? "Sent. Brazework emailed it to the sponsor; your address isn't shared." : "Saved. The sponsor sees it on their page for this team." };
}
