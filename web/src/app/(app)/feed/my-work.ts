import { dbFeatures } from "@/lib/db-features";
import { kindOfFile } from "@/lib/project-file-types";
import { signedUrls } from "@/lib/signed-urls";
import { getViewer } from "@/lib/supabase/server";

// Your work on Home (work-shelf.tsx): each project with the newest photo, video or 3D model you added to it, and where
// it stands. Only ever your own files: a project with none shows a place to add one, never a stand-in.
export type Cover = { kind: "image" | "video" | "model"; name: string; src: string };
export type Piece = { id: string; title: string; hidden: boolean; updated: string; cover: Cover | null; model: Cover | null; files: number; signed: number; waiting: number; explained: boolean; /** Who signed it last, by name. */ by: string };

type Row = { id: string; title: string; private?: boolean; updated_at?: string };
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export async function myWork(projects: Row[], cards: { title: string; done: boolean }[], milestones: { project_id: string; status: string; reviewer_name?: string | null; community_name?: string | null }[]): Promise<Piece[]> {
  const { supabase } = await getViewer();
  const top = projects.slice(0, 8), ids = top.map((p) => p.id);
  const { data } = ids.length && (await dbFeatures()).projectFiles
    ? await supabase.from("project_files").select("project_id, name, path, kind").in("project_id", ids).order("created_at", { ascending: false }).limit(400) : { data: [] };
  const files = (data ?? []) as { project_id: string; name: string; path: string | null; kind: string }[];
  const newest = (id: string, kinds: string[]) => files.find((f) => f.project_id === id && f.path && kinds.includes(kindOfFile(f.name) ?? ""));
  const picks = top.map((p) => ({ seen: newest(p.id, ["image"]) ?? newest(p.id, ["video"]), model: newest(p.id, ["model"]) }));
  const paths = picks.flatMap((x) => [x.seen?.path, x.model?.path]).filter((x): x is string => !!x);
  const src = paths.length ? await signedUrls(supabase, "project-files", paths) : new Map<string, string>();
  const cover = (f?: { name: string; path: string | null }): Cover | null => {
    const url = f?.path && src.get(f.path);
    return url ? { kind: kindOfFile(f!.name) as Cover["kind"], name: f!.name, src: url } : null;
  };
  return top.map((p, i) => {
    const mine = milestones.filter((m) => m.project_id === p.id);
    return {
      id: p.id, title: p.title, hidden: !!p.private, updated: p.updated_at ?? "", cover: cover(picks[i].seen), model: cover(picks[i].model),
      files: files.filter((f) => f.project_id === p.id).length,
      signed: mine.filter((m) => m.status === "verified").length, waiting: mine.filter((m) => m.status === "pending").length,
      by: mine.filter((m) => m.status === "verified").map((m) => m.reviewer_name || m.community_name || "").find(Boolean) ?? "",
      explained: cards.some((c) => c.done && same(c.title, p.title)),
    };
  });
}
