"use server";
import { kindOfFile } from "@/lib/project-file-types";
import { signedUrls } from "@/lib/signed-urls";
import { getViewer } from "@/lib/supabase/server";
import { dbFeatures } from "@/lib/db-features";

/** The photo, video or 3D model a conversation with Torch shows for a project: the newest one the member can open. */
export type Shot = { kind: "image" | "video" | "model"; src: string; name: string; title: string };

export async function workShot(id: string): Promise<Shot | null> {
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id) || !(await dbFeatures()).projectFiles) return null;
  const { supabase, user } = await getViewer();
  if (!user) return null;
  const [{ data: project }, { data }] = await Promise.all([
    supabase.from("projects").select("title").eq("id", id).maybeSingle(),
    supabase.from("project_files").select("name, path").eq("project_id", id).order("created_at", { ascending: false }).limit(40),
  ]);
  const files = ((data ?? []) as { name: string; path: string | null }[]).filter((f) => f.path);
  const f = ["image", "video", "model"].map((k) => files.find((x) => kindOfFile(x.name) === k)).find(Boolean);
  if (!project || !f) return null;
  const src = (await signedUrls(supabase, "project-files", [f.path!])).get(f.path!);
  return src ? { kind: kindOfFile(f.name) as Shot["kind"], src, name: f.name, title: project.title } : null;
}
