import type { SupabaseClient } from "@supabase/supabase-js";
import { viewUrl } from "@/lib/file-view";
import { mediaUrl, type MediaItem } from "@/lib/media";
import { kindOfFile } from "@/lib/project-file-types";

/** A photo of someone's work, with what its owner pointed out on it. */
export type Pic = { src: string; alt: string; notes: { x: number; y: number; t: string }[]; project: string; name: string };
type Db = Pick<SupabaseClient, "from">;

/** The photos behind signed results, newest first, by result: from the public updates on the project each belongs to. Read as
 *  the person looking, so what an owner keeps private stays out. A result with no photo isn't here. */
/** One photo each, never the same one twice, in the order they're shown (2027-01-01). One with nothing new left has none. */
export function oneEach(pics: Record<string, Pic[]>, order: string[], seen = new Set<string>()): Record<string, Pic[]> {
  return Object.fromEntries(order.flatMap((id) => { const p = pics[id]?.find((x) => !seen.has(x.src)); if (!p) return []; seen.add(p.src); return [[id, [p]]]; }));
}

export async function picturesOfResults(db: Db, results: (string | null | undefined)[]): Promise<Record<string, Pic[]>> {
  const want = [...new Set(results.filter((x): x is string => !!x))].slice(0, 200);
  if (!want.length) return {};
  const { data } = await db.from("milestones").select("id, project_id, projects!inner(title, private)").in("id", want).eq("status", "verified").eq("private", false).eq("projects.private", false);
  const rows = (data ?? []) as unknown as { id: string; project_id: string; projects: { title: string } }[];
  if (!rows.length) return {};
  const { data: posts } = await db.from("posts").select("project_id, media").in("project_id", [...new Set(rows.map((r) => r.project_id))]).eq("status", "visible").order("created_at", { ascending: false }).limit(300);
  const by = new Map<string, Pic[]>();
  for (const p of (posts ?? []) as { project_id: string; media: MediaItem[] | null }[]) for (const m of p.media ?? []) if (m.type === "image") {
    const name = rows.find((r) => r.project_id === p.project_id)?.projects.title ?? "";
    by.set(p.project_id, [...(by.get(p.project_id) ?? []), { src: mediaUrl(m.path), alt: m.alt || `Photo of ${name}`, notes: m.notes ?? [], project: p.project_id, name }]);
  }
  // A photo added as a file on the project, when nothing was posted with one.
  const left = [...new Set(rows.map((r) => r.project_id))].filter((id) => !by.has(id));
  if (left.length) {
    const { data: files } = await db.from("project_files").select("id, project_id, name").in("project_id", left).eq("kind", "file").order("created_at", { ascending: false }).limit(200);
    for (const f of (files ?? []) as { id: number; project_id: string; name: string }[]) if (kindOfFile(f.name) === "image") { const name = rows.find((r) => r.project_id === f.project_id)?.projects.title ?? ""; by.set(f.project_id, [...(by.get(f.project_id) ?? []), { src: viewUrl(f.id), alt: `Photo of ${name}`, notes: [], project: f.project_id, name }]); }
  }
  return Object.fromEntries(rows.flatMap((r) => (by.has(r.project_id) ? [[r.id, by.get(r.project_id)!.slice(0, 4)]] : [])));
}
