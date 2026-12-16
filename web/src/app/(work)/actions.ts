"use server";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { claudeClient } from "@/lib/claude";
import { buildClaimEmail } from "@/lib/claim-email";
import { COPILOT_MODEL, copilotEnabled } from "@/lib/copilot";
import { mailer } from "@/lib/email";
import { takeEmberCredits } from "@/lib/ember-quota";
import { env } from "@/lib/env";
import { friendlyError } from "@/lib/forge";
import { blocking, findLeaks } from "@/lib/leak-check";
import { notesKey, sealNotes } from "@/lib/promo-notes";
import { createAdminClient } from "@/lib/supabase/admin";
import { getViewer } from "@/lib/supabase/server";
import { armVouch } from "@/lib/vouch-ask";
import { NOTES_MAX, draftPrompt, plainDrafts, readModelDrafts, type Metric, type WeeklyDrafts } from "@/lib/weekly-drafts";

// The engineer's record (Linear BRA-150): draft a week, save it, ask someone to sign, edit a claim,
// share links, and the signer's two answers. Database rules live in supabase/engineer-record.sql.

export type Result<T = undefined> = { ok: true; message: string; data?: T } | { ok: false; message: string };
const fail = (message: string) => ({ ok: false, message }) as const;
const reason = (e: { message?: string; code?: string }) => (e.code === "P0001" ? e.message ?? friendlyError(e) : friendlyError(e));
const ID_RE = /^[A-Za-z0-9-]{1,64}$/;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** Two drafts from the week's notes: Torch's when it's on, a plain cleanup otherwise. */
export async function draftWeek(notes: string): Promise<Result<WeeklyDrafts>> {
  const text = String(notes ?? "").trim().slice(0, NOTES_MAX);
  if (text.length < 15) return fail("Say a little more about what you did: a sentence or two is enough.");
  const { supabase, user } = await getViewer();
  if (!user) return fail("Log in again.");
  const { data: me } = await supabase.rpc("my_work_profile");
  const stage = (me as { stage?: string | null } | null)?.stage ?? null;
  if (await copilotEnabled()) {
    const credits = await takeEmberCredits(supabase, "writeup");
    if (credits.ok) {
      try {
        const res = await (await claudeClient()).messages.create({
          model: COPILOT_MODEL,
          max_tokens: 2500,
          output_config: { effort: "low" },
          system: draftPrompt(stage),
          messages: [{ role: "user", content: text }],
        });
        const raw = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
        const d = readModelDrafts(raw, text);
        if (d) return { ok: true, message: "", data: d };
      } catch {
        // Falls through to the plain draft.
      }
    }
  }
  return { ok: true, message: "Torch is off here, so this is your own words tidied up. Edit both before you save.", data: plainDrafts(text) };
}

export type Seal = { sealed: boolean; releaseOn: string | null; outline: string; exportControlled: boolean };
type SaveWeek = { title: string; claim: string; skills: string[]; metrics: Metric[]; promo: string[]; notes: string; cleared: boolean; seal?: Seal };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const sealArgs = (id: string, seal: Seal, cleared = false) => ({
  p_id: id, p_sealed: !!seal.sealed, p_release_on: seal.releaseOn && DATE_RE.test(seal.releaseOn) ? seal.releaseOn : null,
  p_outline: String(seal.outline ?? "").slice(0, 120), p_export_controlled: !!seal.exportControlled, p_cleared: cleared,
});

export async function saveWeek(input: SaveWeek): Promise<Result<{ id: string }>> {
  const { supabase, user } = await getViewer();
  if (!user) return fail("Log in again.");
  const claim = String(input.claim ?? "").replace(/\s+/g, " ").trim();
  const leaks = findLeaks(claim, String(input.notes ?? ""));
  if (blocking(leaks).length) return fail(`Take this out of the public claim first: ${blocking(leaks)[0].text}. ${blocking(leaks)[0].why}`);
  if (leaks.length && !input.cleared) return fail("Fix the flagged words, or confirm they're cleared to share.");
  const promo = (input.promo ?? []).map((b) => String(b).trim()).filter(Boolean).slice(0, 8);
  const key = notesKey();
  const notesEnc = promo.length && key ? sealNotes(promo.map((b) => `- ${b}`).join("\n"), user.id, key) : "";
  const { data, error } = await supabase.rpc("log_week", {
    p_title: String(input.title ?? "").slice(0, 120),
    p_claim: claim,
    p_skills: (input.skills ?? []).map(String).slice(0, 12),
    p_metrics: (input.metrics ?? []).slice(0, 6),
    p_notes_enc: notesEnc,
  });
  if (error) return fail(reason(error));
  const id = String(data);
  if (input.seal?.sealed) {
    const outlineLeaks = blocking(findLeaks(String(input.seal.outline ?? "")));
    const sealed = outlineLeaks.length
      ? { error: { message: `Take this out of the outline: ${outlineLeaks[0].text}.`, code: "P0001" } }
      : await supabase.rpc("set_claim_seal", sealArgs(id, input.seal));
    if (sealed.error) {
      // Never leave a claim meant to stay private sitting open: take it off the shared record until it's sealed.
      await supabase.rpc("save_claim", { p_id: id, p_claim: claim, p_skills: (input.skills ?? []).map(String).slice(0, 12), p_on_dossier: false });
      revalidatePath("/work/record");
      return { ok: true, message: `Saved, but not sealed: ${reason(sealed.error)} It's hidden from your shared record until you seal it in My record.`, data: { id } };
    }
  }
  revalidatePath("/work/record");
  const kept = promo.length && !key ? " Your promotion entry wasn't kept: private entries are switched off on this server." : "";
  const sealedNote = input.seal?.sealed ? " Sealed: companies see only your outline until you release it." : "";
  return { ok: true, message: `Saved to your record.${sealedNote}${kept}`, data: { id } };
}

export async function askSignature(milestoneId: string, email: string, relationship: string): Promise<Result> {
  if (!ID_RE.test(milestoneId)) return fail("That entry wasn't found.");
  const { supabase, user } = await getViewer();
  if (!user) return fail("Log in again.");
  const mail = mailer();
  const admin = createAdminClient();
  if (!mail.enabled || !admin) return fail("Email isn't available right now, so we can't send the ask. Try again later.");
  const { data: id, error } = await supabase.rpc("ask_claim_signature", {
    p_milestone: milestoneId, p_email: String(email ?? "").trim(), p_relationship: relationship, p_token_hash: sha(crypto.randomUUID()),
  });
  if (error) return fail(error.code === "42501" ? "You can only ask about your own work." : reason(error));
  const withdraw = () => admin.from("milestone_vouches").update({ state: "withdrawn" }).eq("id", id);
  const token = await armVouch(admin, id as number);
  if (!token) { await withdraw(); return fail("We couldn't send the ask. Try again in a moment."); }
  const [{ data: me }, { data: m }] = await Promise.all([
    supabase.from("profiles").select("first_name, last_name").eq("id", user.id).maybeSingle(),
    supabase.from("milestones").select("zero_ip_summary, skills_tags").eq("id", milestoneId).maybeSingle(),
  ]);
  const sent = await mail.send(buildClaimEmail({
    to: String(email).trim(),
    member: `${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim(),
    claim: m?.zero_ip_summary ?? "",
    skills: (m?.skills_tags as string[] | null) ?? [],
    link: `${env.siteUrl}/verify/${token}`,
  }));
  if (!sent.ok) { await withdraw(); return fail("We couldn't send the email. Check the address and try again."); }
  revalidatePath("/work/record");
  return { ok: true, message: `Asked. We emailed ${String(email).trim()}; you'll see it here when they answer.` };
}

export async function saveClaim(id: string, claim: string, skills: string[], onDossier: boolean, cleared: boolean): Promise<Result<{ status: string }>> {
  if (!ID_RE.test(id)) return fail("That entry wasn't found.");
  const { supabase, user } = await getViewer();
  if (!user) return fail("Log in again.");
  const leaks = findLeaks(claim);
  if (blocking(leaks).length) return fail(`Take this out first: ${blocking(leaks)[0].text}. ${blocking(leaks)[0].why}`);
  if (leaks.length && !cleared) return fail("Fix the flagged words, or confirm they're cleared to share.");
  const { data, error } = await supabase.rpc("save_claim", { p_id: id, p_claim: claim, p_skills: skills.slice(0, 12), p_on_dossier: onDossier });
  if (error) return fail(reason(error));
  revalidatePath("/work/record");
  return { ok: true, message: data === "invalidated" ? "Saved. The old signature no longer matches; ask them to sign the new words." : "Saved.", data: { status: String(data) } };
}

export async function createShareLink(label: string, days: number | null): Promise<Result<{ url: string }>> {
  const { supabase, user } = await getViewer();
  if (!user) return fail("Log in again.");
  const { data, error } = await supabase.rpc("create_share_link", { p_label: String(label ?? "").trim(), p_days: days });
  if (error) return fail(reason(error));
  revalidatePath("/work/share");
  return { ok: true, message: "Link made. Copy it now: for your privacy we don't show it again.", data: { url: `${env.siteUrl}/d/${data}` } };
}

export async function revokeShareLink(id: string): Promise<Result> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail("That link wasn't found.");
  const { supabase, user } = await getViewer();
  if (!user) return fail("Log in again.");
  const { error } = await supabase.rpc("revoke_share_link", { p_id: id });
  if (error) return fail(reason(error));
  revalidatePath("/work/share");
  return { ok: true, message: "Revoked. The link now shows nothing." };
}

export async function saveWorkProfile(stage: string, employerDomain: string, openToWork: boolean, stealth: boolean): Promise<Result> {
  const { supabase, user } = await getViewer();
  if (!user) return fail("Log in again.");
  const { error } = await supabase.rpc("set_work_profile", { p_stage: stage || null, p_employer_domain: employerDomain, p_open_to_work: openToWork, p_stealth: stealth });
  if (error) return fail(reason(error));
  revalidatePath("/work/settings");
  return { ok: true, message: "Saved." };
}

// ---------- The signer (no account) ----------
const TOKEN_RE = /^[A-Za-z0-9_-]{20,100}$/;

/** A salted hash of the signer's IP for the audit trail, never the IP itself. The salt changes daily. */
async function ipHash(): Promise<string | null> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "").split(",")[0].trim();
  return ip ? sha(`${new Date().toISOString().slice(0, 10)}|${ip}`) : null;
}

export async function signClaim(token: string, name: string, title: string, safeHarbor: boolean): Promise<Result<{ hash: string; signedAt: string; domain: string }>> {
  if (!TOKEN_RE.test(token)) return fail("That link isn't valid.");
  if (!safeHarbor) return fail("Tick the Safe Harbor box to sign.");
  const { supabase } = await getViewer();
  const { data, error } = await supabase.rpc("sign_claim", { p_token_hash: sha(token), p_name: name, p_title: title, p_safe_harbor: true, p_ip_hash: await ipHash() });
  if (error) return fail(reason(error));
  const d = data as { hash?: string | null; signed_at?: string | null; domain?: string | null };
  return { ok: true, message: "Signed.", data: { hash: d.hash ?? "", signedAt: d.signed_at ?? "", domain: d.domain ?? "" } };
}

export async function askChanges(token: string, note: string): Promise<Result> {
  if (!TOKEN_RE.test(token)) return fail("That link isn't valid.");
  const { supabase } = await getViewer();
  const { error } = await supabase.rpc("claim_changes", { p_token_hash: sha(token), p_note: String(note ?? "").trim() });
  if (error) return fail(reason(error));
  return { ok: true, message: "Sent. They'll see your note and can send you a new version." };
}

/** Seal a claim (sign now, show later) or release it. Sealing never changes the words, so a signature holds. */
export async function sealClaim(id: string, seal: Seal, cleared = false): Promise<Result> {
  if (!ID_RE.test(id)) return fail("That entry wasn't found.");
  const { supabase, user } = await getViewer();
  if (!user) return fail("Log in again.");
  if (seal.sealed) {
    const leaks = blocking(findLeaks(String(seal.outline ?? "")));
    if (leaks.length) return fail(`Take this out of the outline: ${leaks[0].text}. ${leaks[0].why}`);
  }
  const { error } = await supabase.rpc("set_claim_seal", sealArgs(id, seal, cleared));
  if (error) return fail(reason(error));
  revalidatePath("/work/record");
  return { ok: true, message: seal.sealed ? "Sealed. Companies see only the outline until it opens." : "Released. The full claim now shows on your record." };
}
