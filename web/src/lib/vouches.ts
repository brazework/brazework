"use server";
import type { Checked } from "@/lib/torch-check-words";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { friendlyError } from "@/lib/forge";
import { LINKEDIN_ADD_HERE } from "@/lib/linkedin";
import { needsLinkedin, saveLinkedinFrom } from "@/lib/linkedin-gate";
import { sealDue } from "@/lib/seal-run";
import type { Signature } from "@/lib/signatures";
import { createClient, getViewer } from "@/lib/supabase/server";
import { RELATIONSHIPS, type Relationship, type SignerRole } from "@/lib/vouch-email";
import { askProjectSignoff, askToVouch, type VouchState } from "@/lib/vouch-ask";

// Vouches (supabase/vouches.sql, Linear FIX-94): proof without a club. The database decides who may
// ask and what a vouch needs; these actions make the link, email it, and turn errors into sentences.
// The raw link token exists only here and in the email: the database keeps its sha256, and the member
// never sees the link (they could vouch for themselves with it).

export type { VouchState };
const reason = (e: { message?: string; code?: string }) => (e.code === "P0001" ? e.message ?? friendlyError(e) : friendlyError(e));
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

const ask = z.object({
  milestoneId: z.string().min(1).max(64),
  email: z.string().trim().toLowerCase().email("Enter their email address.").max(254),
  relationship: z.enum(Object.keys(RELATIONSHIPS) as [Relationship, ...Relationship[]], { message: "Pick how they know your work." }),
});

// quiet: don't refresh the page (Today's triage card says what happened itself).
export async function requestVouch(milestoneId: string, email: string, relationship: string, quiet = false, linkedin?: string): Promise<VouchState & { linkedin?: boolean }> {
  const v = ask.safeParse({ milestoneId, email, relationship });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Check the form." };
  const viewer = await getViewer();
  if (!viewer.user) return { ok: false, message: "Log in again." };
  if (linkedin !== undefined) {
    const bad = await saveLinkedinFrom(viewer.supabase, linkedin);
    if (bad) return { ok: false, message: bad, linkedin: true };
    if (await needsLinkedin(viewer.supabase)) return { ok: false, message: LINKEDIN_ADD_HERE, linkedin: true };
  }
  const asked = await askToVouch(viewer, v.data.milestoneId, v.data.email, v.data.relationship);
  if (!asked.ok) return asked;
  const { user } = viewer;
  if (!quiet) revalidatePath(`/u/${user.id}`);
  return asked;
}

const answer = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, "That link isn't valid."),
  vouch: z.boolean(),
  name: z.string().trim().max(80),
  title: z.string().trim().max(80),
  saw: z.string().trim().max(600),
  knowsFrom: z.string().trim().max(300),
});

// One person signs off several results on a project, from one email (lib/vouch-ask.ts).
export async function requestProjectSignoff(projectId: string, milestoneIds: string[], email: string, relationship: string): Promise<VouchState> {
  const v = ask.safeParse({ milestoneId: milestoneIds[0] ?? "", email, relationship });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Check the form." };
  if (!z.array(z.string().min(1).max(64)).max(5).safeParse(milestoneIds).success || !/^[A-Za-z0-9_-]{1,64}$/.test(projectId)) return { ok: false, message: "Check the results you picked." };
  const viewer = await getViewer();
  if (!viewer.user) return { ok: false, message: "Log in again." };
  const r = await askProjectSignoff(viewer, projectId, milestoneIds, v.data.email, v.data.relationship);
  if (r.ok) revalidatePath(`/projects/${projectId}`);
  return r;
}

export async function answerVouch(input: { token: string; vouch: boolean; name: string; title: string; saw: string; knowsFrom: string }): Promise<VouchState> {
  const v = answer.safeParse(input);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Check the form." };
  const supabase = await createClient();
  const d = v.data;
  const { data, error } = await supabase.rpc("answer_vouch", { p_token_hash: hash(d.token), p_vouch: d.vouch, p_name: d.name, p_title: d.title, p_saw: d.saw, p_knows_from: d.knowsFrom });
  if (error) return { ok: false, message: reason(error) };
  if (data === "vouched") after(() => sealDue().catch(() => {}));
  return { ok: true, message: data === "vouched" ? "Thank you. Your signature is on their record, with your name on it." : "Done. We've let them know, and nothing was added to their record." };
}

/** For the vouch page: what the link is about (null when it isn't a live link). */
export async function previewVouch(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc("vouch_preview", { p_token_hash: hash(token) });
  return (data ?? null) as null | {
    state: "asked" | "vouched" | "declined" | "expired" | "withdrawn"; email: string; relationship: SignerRole; member: string; project: string;
    title: string; detail: string; evidence: string; evidence_items: { type: string; url?: string; path?: string; poster?: string }[]; achieved_on: string | null; expires_at: string;
    // The class a professor's end-of-project ask is for (supabase/class-signoffs.sql); null otherwise.
    class?: string | null;
  };
}

/** The tool that drafted the milestone, "Torch" or a connected AI tool, or "" (supabase/torch-via.sql). */
export async function vouchVia(token: string): Promise<string> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return "";
  const supabase = await createClient();
  const { data } = await supabase.rpc("vouch_via", { p_token_hash: hash(token) });
  return typeof data === "string" ? data : "";
}

/** What Torch saw when it read the milestone's evidence (supabase/torch-checks.sql), or null. */
export async function vouchTorchCheck(token: string): Promise<Checked | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("vouch_torch_check", { p_token_hash: hash(token) });
  if (error || !data || typeof data !== "object") return null;
  const c = data as Checked;
  return Array.isArray(c.claims) && c.claims.length && c.line ? c : null;
}

// ---------- Several asks at once (supabase/signer-tools.sql) ----------
export type InboxAsk = { id: number; relationship: SignerRole; expires_at: string; member: string; project: string; title: string; detail: string; achieved_on: string | null; links: string[] };

/** The other asks sent to the same address as this link (empty unless the link is live or was used today). */
export async function vouchInbox(token: string): Promise<InboxAsk[]> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("vouch_inbox", { p_token_hash: hash(token) });
  return error ? [] : ((data ?? []) as InboxAsk[]);
}

const many = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, "That link isn't valid."),
  name: z.string().trim().max(80),
  title: z.string().trim().max(80),
  items: z.array(z.object({ id: z.number().int().positive(), vouch: z.boolean(), saw: z.string().trim().max(600), knowsFrom: z.string().trim().max(300) })).min(1, "Pick at least one.").max(20),
});

export type BatchResult = { ok: boolean; message: string; results?: { id: number; ok: boolean; message: string }[] };

/** Answer several asks from one page. Each one is checked on its own; a refused one doesn't stop the rest. */
export async function answerVouches(input: { token: string; name: string; title: string; items: { id: number; vouch: boolean; saw: string; knowsFrom: string }[] }): Promise<BatchResult> {
  const v = many.safeParse(input);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Check the form." };
  const supabase = await createClient();
  const items = v.data.items.map((i) => ({ id: i.id, vouch: i.vouch, saw: i.saw, knows_from: i.knowsFrom }));
  const { data, error } = await supabase.rpc("answer_vouches", { p_token_hash: hash(v.data.token), p_name: v.data.name, p_title: v.data.title, p_items: items });
  if (error) return { ok: false, message: reason(error) };
  const rows = (data ?? []) as { id: number; ok: boolean; result?: string; message?: string }[];
  const results = rows.map((r) => ({ id: Number(r.id), ok: r.ok, message: r.ok ? (r.result === "vouched" ? "Signed." : "Declined.") : r.message ?? "That one didn't go through." }));
  const done = results.filter((r) => r.ok).length;
  if (rows.some((r) => r.result === "vouched")) after(() => sealDue().catch(() => {}));
  return { ok: done > 0, results, message: done === results.length ? `Done: ${done} answered. Thank you.` : `${done} of ${results.length} answered. The rest say why below.` };
}

// ---------- What you've signed ----------
export async function mySignatures() {
  const { supabase, user } = await getViewer();
  if (!user) return null;
  const { data, error } = await supabase.rpc("my_signatures");
  return error ? null : ((data ?? []) as Signature[]);
}
