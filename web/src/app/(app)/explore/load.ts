import { viewUrl } from "@/lib/file-view";
import { photosOf } from "@/lib/photos";
import { kindOfFile } from "@/lib/project-file-types";
import { classesAmong, signedOn, signerRole } from "@/lib/signed-result";
import type { getViewer } from "@/lib/supabase/server";
import { mediaUrl, type MediaItem } from "@/lib/media";
import { fitsOf, type Fit } from "@/lib/torch-work";
import { asOpening, WAYS } from "@/lib/ways";
import type { Look } from "../feed/look";

/** A project with at least one result someone signed: what it looks like, and each signed result with who signed it. */
export type Piece = {
  id: string; title: string; summary: string; tags: string[]; tools: string[]; looks: Look[];
  owner: { id: string; first: string; last: string; headline: string; field: string; photo: string | null };
  /** What's open that work like this is asked for. */ fits: Fit[];
  signed: { id: string; title: string; detail: string; by: string; role: string; on: string; /** The signer's page, or the club's. */ byHref: string }[];
};

const SHOWN = 60;
type Row = {
  id: string; title: string; detail: string; public_line: string; reviewer_name: string; reviewer_role: string; reviewer_id: string | null; vouched_by: string; community_name: string; community_id: string | null; reviewed_at: string | null;
  projects: { id: string; title: string; summary: string; tags: string[]; tools?: string[]; owner_id: string; profiles: { first_name: string; last_name: string; headline: string; field: string } | null } | null;
};

/** Projects with public, signed work, the newest signature first. Read as the person looking, so row-level security decides;
 *  what an owner keeps private stays out even for the owner, since this is the page everyone sees. */
export async function loadPieces(supabase: Awaited<ReturnType<typeof getViewer>>["supabase"], on: { tools: boolean; files: boolean }): Promise<Piece[]> {
  const { data } = await supabase.from("milestones")
    .select(`id, title, detail, public_line, reviewer_name, reviewer_role, reviewer_id, vouched_by, community_name, community_id, reviewed_at, projects!inner(id, title, summary, tags, private, owner_id${on.tools ? ", tools" : ""}, profiles!projects_owner_id_fkey(first_name, last_name, headline, field))`)
    .eq("status", "verified").eq("private", false).eq("projects.private", false)
    .order("reviewed_at", { ascending: false, nullsFirst: false }).limit(300);
  const by = new Map<string, Row[]>();
  for (const r of (data ?? []) as unknown as Row[]) if (r.projects) by.set(r.projects.id, [...(by.get(r.projects.id) ?? []), r]);
  const groups = [...by.values()].slice(0, SHOWN);
  if (!groups.length) return [];
  const [classes, files, photos, shots] = await Promise.all([
    classesAmong(supabase, groups.flat().map((m) => m.community_id)),
    on.files ? supabase.from("project_files").select("id, project_id, name").in("project_id", groups.map((g) => g[0].projects!.id)).eq("kind", "file").order("created_at", { ascending: false }).limit(600) : { data: [] },
    photosOf(supabase, groups.map((g) => g[0].projects!.owner_id)),
    supabase.from("posts").select("project_id, media").in("project_id", groups.map((g) => g[0].projects!.id)).eq("status", "visible").order("created_at", { ascending: false }).limit(300),
  ]);
  const rows = (files.data ?? []) as { id: number; project_id: string; name: string }[];
  const order = ["image", "video"], today = new Date().toISOString().slice(0, 10);
  const ways = WAYS.filter((w) => !w.closes || w.closes >= today).map(asOpening);
  return groups.map((g) => {
    const p = g[0].projects!;
    const looks = rows.filter((f) => f.project_id === p.id).flatMap((f) => { const kind = kindOfFile(f.name); return kind && order.includes(kind) ? [{ kind: kind as Look["kind"], name: f.name, src: viewUrl(f.id) }] : []; });
    // Photos and video from its updates come with it: they say what it is faster than a file does.
    for (const x of (shots.data ?? []) as { project_id: string; media: MediaItem[] | null }[]) if (x.project_id === p.id) for (const m of x.media ?? []) if (m.type === "image") looks.push({ kind: "image", name: "Photo", src: mediaUrl(m.path) });
    looks.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
    return {
      id: p.id, title: p.title, summary: p.summary.trim() === p.title.trim() ? "" : p.summary, tags: p.tags ?? [], tools: p.tools ?? [], looks: looks.slice(0, 8),
      owner: { id: p.owner_id, first: p.profiles?.first_name ?? "", last: p.profiles?.last_name ?? "", headline: p.profiles?.headline ?? "", field: p.profiles?.field ?? "", photo: photos[p.owner_id] ?? null },
      fits: fitsOf([p.title, p.summary, ...(p.tools ?? []), ...g.flatMap((m) => [m.public_line || m.title, m.detail])].join(". "), { needs: [], open: [], ways }, 2),
      signed: g.map((m) => ({ id: m.id, title: m.public_line || m.title, detail: m.detail, by: m.vouched_by || m.reviewer_name || "an officer", role: m.vouched_by ? "" : [signerRole(m.reviewer_role, !!m.community_id && classes.has(m.community_id)), m.community_name].filter(Boolean).join(", "), on: signedOn(m.reviewed_at), byHref: m.reviewer_id ? `/u/${m.reviewer_id}` : m.community_id ? `/c/${m.community_id}` : "" })),
    };
  });
}
