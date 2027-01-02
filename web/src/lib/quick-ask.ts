"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { friendlyError } from "@/lib/forge";
import { addMilestone, type MilestoneState } from "@/lib/milestones";
import type { MediaItem } from "@/lib/media";
import { getViewer } from "@/lib/supabase/server";

// "Who saw it work?" on a project (app/(app)/projects/[id]/who-saw.tsx): their email and one tap. What happened and the
// photo are already on the project, so they aren't asked for again. Everything else is the same ask as the full form.
export async function askWhoSaw(before: MilestoneState, form: FormData): Promise<MilestoneState> {
  const project = String(form.get("projectId") ?? "");
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  if (!String(form.get("vouchEmail") ?? "").trim()) return { ok: false, message: "Enter the email of the person who saw it." };
  form.set("verifyBy", "vouch"); form.set("showOnProfile", "on");
  return withProof(supabase, project, user.id, before, form);
}

/** "It works" on a company's problem (app/(app)/challenges/[id]): the result, its proof, and the company hears about it. */
export async function shipToCompany(before: MilestoneState, form: FormData): Promise<MilestoneState> {
  const entry = Number(form.get("entryId")), { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  if (!Number.isSafeInteger(entry)) return { ok: false, message: "Take the problem on first." };
  form.set("verifyBy", "later"); form.set("showOnProfile", "on");
  const r = await withProof(supabase, String(form.get("projectId") ?? ""), user.id, before, form);
  if (!r.ok || !r.id) return r;
  const { error } = await supabase.rpc("ship_entry", { p_entry: entry, p_milestone: r.id });
  if (error) {
    await supabase.from("milestones").delete().eq("id", r.id).eq("owner_id", user.id);
    return { ok: false, message: error.code === "P0001" || error.code === "42501" ? error.message : friendlyError(error) };
  }
  revalidatePath(`/challenges/${String(form.get("challengeId") ?? "")}`);
  return { ok: true, message: "Sent." };
}

/** The proof: a link they gave (a pull request, a dashboard, a write-up), or the project's own photo. */
async function withProof(supabase: DB, project: string, uid: string, before: MilestoneState, form: FormData): Promise<MilestoneState> {
  const link = String(form.get("evidence") ?? "").trim();
  const pic = link ? null : await photoFor(supabase, project, uid);
  if (pic === "unread") return { ok: false, message: "We couldn't read your photo just now. Try again, or send a link instead." };
  if (!link && !pic) return { ok: false, message: "Add a link that shows it: a pull request, a dashboard, a write-up." };
  form.set("evidence", link && !/^https?:\/\//i.test(link) ? `https://${link}` : link);
  form.set("evidenceMedia", pic ? JSON.stringify([{ type: "image", path: pic.path }]) : "");
  const r = await addMilestone(before, form);
  // Nothing was saved: don't leave the copy behind.
  if (!r.ok && pic?.copied) await supabase.storage.from("media").remove([pic.path]);
  return r;
}

type DB = Awaited<ReturnType<typeof getViewer>>["supabase"];

/** The photo that goes with the ask: one they already posted on it, or a copy of the project's newest photo. The copy is
 *  saved again smaller, which drops what a camera hides in the file, like where it was taken. */
async function photoFor(supabase: DB, project: string, uid: string): Promise<{ path: string; copied: boolean } | "unread" | null> {
  const [{ data: posts }, { data: files }] = await Promise.all([
    supabase.from("posts").select("media").eq("project_id", project).eq("author_id", uid).order("created_at", { ascending: false }).limit(20),
    supabase.from("project_files").select("name, path").eq("project_id", project).eq("added_by", uid).eq("kind", "file").order("id", { ascending: false }).limit(40),
  ]);
  const posted = (posts ?? []).flatMap((x) => (x.media ?? []) as MediaItem[]).find((m) => m.type === "image" && m.path.startsWith(`${uid}/`));
  if (posted) return { path: posted.path, copied: false };
  const file = ((files ?? []) as { name: string; path: string | null }[]).find((x) => x.path && /\.(jpe?g|png|webp)$/i.test(x.name));
  if (!file?.path) return null;
  try {
    const { data } = await supabase.storage.from("project-files").download(file.path);
    if (!data) return "unread";
    const { default: sharp } = await import("sharp");
    const small = await sharp(Buffer.from(await data.arrayBuffer()), { limitInputPixels: 60_000_000 }).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 84 }).toBuffer();
    const path = `${uid}/${randomUUID()}.jpg`;
    const { error } = await supabase.storage.from("media").upload(path, small, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
    return error ? "unread" : { path, copied: true };
  } catch { return "unread"; }
}
