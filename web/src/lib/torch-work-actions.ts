"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { looksOf } from "@/app/(app)/feed/look";
import { dbFeatures } from "@/lib/db-features";
import { removeMilestone, saveMilestoneDraft } from "@/lib/milestones";
import { updateProjectFields } from "@/lib/projects";
import { getViewer } from "@/lib/supabase/server";
import type { TorchWork, Used } from "@/lib/torch-work";
import { freshFits, torchReads } from "@/lib/torch-work-run";

// What you do with what Torch drafted (supabase/torch-work.sql). Every button changes only your own project, and can be undone.
export type Did = TorchWork & { title: string; pic: string | null; now: string; hidden: boolean };
const ID = /^[A-Za-z0-9-]{1,64}$/;

/** Torch's drafts on your projects, newest first, with the project's own photo. One project when it's named. */
export async function torchDid(project?: string): Promise<Did[]> {
  const { supabase: db, user } = await getViewer();
  if (!user || !(await dbFeatures()).torchWork || (project !== undefined && !ID.test(project))) return [];
  const q = db.from("torch_work").select("project_id, state, found, used, started_at, projects!inner(title, summary, private)").eq("uid", user.id).order("started_at", { ascending: false }).limit(12);
  const { data } = await (project ? q.eq("project_id", project) : q);
  const rows = ((data ?? []) as unknown as (TorchWork & { projects: { title: string; summary: string; private: boolean } })[]).filter((r) => !r.used.all);
  if (!rows.length) return [];
  const ids = rows.map((r) => r.project_id), [looks, fits] = await Promise.all([looksOf(db, ids), freshFits(ids).catch(() => ({}) as Awaited<ReturnType<typeof freshFits>>)]), pic = (id: string) => (looks[id]?.kind === "image" ? looks[id].src : null);
  return rows.map(({ projects: p, ...r }) => ({ ...r, found: { ...r.found, fits: fits[r.project_id] ?? [] }, title: p.title, now: p.summary ?? "", hidden: p.private, pic: pic(r.project_id) }));
}

/** New work and its files are saved: Torch goes over it after this answers. */
export async function goOver(project: string): Promise<void> { if (ID.test(project)) after(() => torchReads(project)); }
/** Ask Torch to read it now. Comes back with what it left. */
export async function readNow(project: string): Promise<{ did: Did | null; why: string }> {
  if (!ID.test(project)) return { did: null, why: "That project wasn't found." };
  const how = await torchReads(project), did = (await torchDid(project))[0] ?? null;
  return { did, why: how === "off" ? "Torch isn't switched on here yet." : how === "failed" ? "I couldn't finish reading that. Try again in a minute." : how === "nothing" && !did ? "Tell me a little more about it first: what it does, and what went wrong." : "" };
}

const mark = async (project: string, part: keyof Used, how: string) => { const { supabase } = await getViewer(); await supabase.rpc("use_torch_work", { p_project: project, p_part: part, p_how: how }); };
type Kept = { ok: boolean; message: string; undo?: string };
const fit = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n).replace(/(?<=[.!?])\s+[^.!?]*$/, ""));

/** Use the write-up, as you left it. `undo` is what was there before. */
export async function useWriteup(project: string, words: string, name = ""): Promise<Kept> {
  const { supabase, user } = await getViewer();
  if (!user || !ID.test(project)) return { ok: false, message: "Log in again." };
  const { data } = await supabase.from("projects").select("title, summary").eq("id", project).eq("owner_id", user.id).maybeSingle(), call = String(name).trim().slice(0, 120);
  if (call.length >= 3) await supabase.from("projects").update({ title: call }).eq("id", project).eq("owner_id", user.id);
  const r = await updateProjectFields(project, { summary: fit(String(words).trim(), 600) });
  if (r.ok) { await mark(project, "writeup", "used"); revalidatePath(`/u/${user.id}`); }
  return { ok: r.ok, message: r.message, undo: JSON.stringify(data ?? {}) };
}
export async function undoWriteup(project: string, was: string): Promise<Kept> {
  const { supabase, user } = await getViewer();
  let old: { title?: unknown; summary?: unknown } = {};
  try { old = JSON.parse(String(was)); } catch { return { ok: false, message: "That can't be undone from here any more." }; }
  if (user && typeof old.title === "string" && old.title.trim()) await supabase.from("projects").update({ title: old.title.slice(0, 120) }).eq("id", project).eq("owner_id", user.id);
  const r = await updateProjectFields(project, { summary: String(old.summary ?? "").slice(0, 600) });
  if (r.ok) await mark(project, "writeup", "open");
  return { ok: r.ok, message: r.message };
}
/** The ask went out for the result Torch found, or they kept it as a draft: it isn't offered again. */
export async function resultTaken(project: string): Promise<void> { if (ID.test(project)) await mark(project, "result", "kept"); }
/** Keep the result Torch found, as a draft only you see, ready for somebody to sign. */
export async function keepResult(project: string, title: string, /** Their own calendar day. */ day: string): Promise<Kept & { id?: string }> {
  const r = await saveMilestoneDraft({ projectId: project, title: String(title).trim().slice(0, 120), evidence: "", achievedOn: String(day) });
  if (r.ok) await mark(project, "result", "kept");
  return { ok: r.ok, message: r.message, id: r.id };
}
export async function undoResult(project: string, id: string): Promise<Kept> {
  const r = await removeMilestone(id);
  if (r.ok) await mark(project, "result", "open");
  return { ok: r.ok, message: r.message };
}
/** Your answer goes in the project's own write-up, in your words. */
export async function answerQuestion(project: string, words: string): Promise<Kept> {
  const { supabase, user } = await getViewer(), said = String(words).trim().slice(0, 1200);
  if (!user || !ID.test(project) || said.length < 3) return { ok: false, message: "Say a little more." };
  const { data } = await supabase.from("project_details").select("details").eq("project_id", project).maybeSingle(), was = (data as { details?: string } | null)?.details ?? "";
  const r = await updateProjectFields(project, { details: `${was}${was ? "\n\n" : ""}${said}`.slice(0, 4000) });
  if (r.ok) await mark(project, "question", "answered");
  return { ok: r.ok, message: r.message, undo: was };
}
export async function putAway(project: string): Promise<void> { if (ID.test(project)) { await mark(project, "all", "hidden"); revalidatePath("/copilot"); } }
