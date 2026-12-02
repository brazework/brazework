"use server";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { askClassPlan, askClassResults } from "@/lib/class-signoff";
import { friendlyError } from "@/lib/forge";
import { createClient, getViewer } from "@/lib/supabase/server";
import type { VouchState } from "@/lib/vouch-ask";

// A class project's professor signs it at the start (the plan) and at the end (the result)
// (supabase/class-signoffs.sql, Linear BRA-9). The database decides who may ask and who may sign; these
// actions make the link, email it (lib/class-signoff.ts), and turn errors into sentences.

const reason = (e: { message?: string; code?: string }) => (e.code === "P0001" ? e.message ?? friendlyError(e) : friendlyError(e));
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const projectId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, "That project isn't available.");

export async function requestClassPlan(project: string, plan: string): Promise<VouchState> {
  const v = z.object({ project: projectId, plan: z.string().trim().min(40, "Say what you'll build in a few sentences, so they know what they're signing.").max(2000, "Keep the plan under 2,000 characters.") }).safeParse({ project, plan });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Check the form." };
  const viewer = await getViewer();
  if (!viewer.user) return { ok: false, message: "Log in again." };
  const r = await askClassPlan(viewer, v.data.project, v.data.plan);
  if (r.ok) revalidatePath(`/projects/${v.data.project}`);
  return r;
}

export async function requestClassResults(project: string, milestoneIds: string[]): Promise<VouchState> {
  const v = z.object({ project: projectId, ids: z.array(z.string().min(1).max(64)).min(1, "Pick at least one result for them to sign.").max(5, "Pick up to 5 results.") }).safeParse({ project, ids: milestoneIds });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Check the results you picked." };
  const viewer = await getViewer();
  if (!viewer.user) return { ok: false, message: "Log in again." };
  const r = await askClassResults(viewer, v.data.project, v.data.ids);
  if (r.ok) revalidatePath(`/projects/${v.data.project}`);
  return r;
}

const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "That link isn't valid.");

export async function answerClassPlan(input: { token: string; sign: boolean; name: string; title: string; note: string }): Promise<VouchState> {
  const v = z.object({ token, sign: z.boolean(), name: z.string().trim().max(80), title: z.string().trim().max(80), note: z.string().trim().max(600) }).safeParse(input);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Check the form." };
  const supabase = await createClient();
  const d = v.data;
  const { data, error } = await supabase.rpc("answer_class_plan", { p_token_hash: hash(d.token), p_sign: d.sign, p_name: d.name, p_title: d.title, p_note: d.note });
  if (error) return { ok: false, message: reason(error) };
  return { ok: true, message: data === "signed" ? "Signed. The team sees your name and today's date on their plan." : "Done. We've let the team know, and nothing was signed." };
}

export type ClassPlanPreview = {
  state: "asked" | "signed" | "declined" | "expired" | "withdrawn"; email: string; member: string; project: string; plan: string;
  class: string; course: string; term: string; signer: string; signed_at: string | null; expires_at: string;
};

/** For the plan's page: what the link is about (null when it isn't a link we know). */
export async function previewClassPlan(t: string): Promise<ClassPlanPreview | null> {
  if (!token.safeParse(t).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("class_plan_preview", { p_token_hash: hash(t) });
  return error ? null : ((data ?? null) as ClassPlanPreview | null);
}
