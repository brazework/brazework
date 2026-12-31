import { mediaUrl, type MediaItem } from "@/lib/media";
import type { SupabaseClient } from "@supabase/supabase-js";
import { viewUrl } from "@/lib/file-view";
import { peekKind } from "@/lib/peek";
import { kindOfFile } from "@/lib/project-file-types";

/** What a project looks like: its newest photo, else its video, else the file or link itself. Never a drawing of a 3D part:
 *  a part opens from the project's files when someone asks for it (Josh, 2026-12-31). Read as the person looking, so
 *  only what they may open. Works from the server and from the browser (the feed's later pages). */
export type Look = { kind: "image" | "video" | "model" | "file" | "link"; name: string; src: string; /** A link: where it goes. */ url?: string };

export async function looksOf(db: Pick<SupabaseClient, "from">, ids: (string | null | undefined)[]): Promise<Record<string, Look>> {
  const want = [...new Set(ids.filter((x): x is string => !!x))];
  if (!want.length) return {};
  // A photo someone posted of it comes first: it shows what it is at a glance.
  const [{ data }, { data: shots }] = await Promise.all([db.from("project_files").select("id, project_id, name, kind, url").in("project_id", want).order("created_at", { ascending: false }).limit(400), db.from("posts").select("project_id, media").in("project_id", want).eq("status", "visible").order("created_at", { ascending: false }).limit(300)]);
  const photo = (id: string) => { for (const p of (shots ?? []) as { project_id: string; media: MediaItem[] | null }[]) { const m = p.project_id === id && (p.media ?? []).find((x) => x.type === "image"); if (m) return { kind: "image" as const, name: "Photo", src: mediaUrl(m.path) }; } return null; };
  const files = (data ?? []) as { id: number; project_id: string; name: string; kind: string; url: string | null }[];
  return Object.fromEntries(want.flatMap((id) => {
    const shot = photo(id); if (shot) return [[id, shot]];
    const all = files.filter((f) => f.project_id === id), mine = all.filter((f) => f.kind === "file");
    const f = (["image", "video"] as const).map((k) => mine.find((x) => kindOfFile(x.name) === k)).find(Boolean);
    if (f) return [[id, { kind: kindOfFile(f.name) as Look["kind"], name: f.name, src: viewUrl(f.id) }]];
    // No picture of it: the thing itself, whatever it is (components/work/peek.tsx).
    const p = mine.find((x) => !["none", "model"].includes(peekKind(x.name))), l = all.find((x) => x.kind === "link");
    return p ? [[id, { kind: "file" as const, name: p.name, src: viewUrl(p.id) }]] : l?.url ? [[id, { kind: "link" as const, name: l.name, src: `/api/link-picture/${l.id}`, url: l.url }]] : [];
  }));
}
