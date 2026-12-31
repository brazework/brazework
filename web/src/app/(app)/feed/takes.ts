import type { SupabaseClient } from "@supabase/supabase-js";
import { mediaUrl, type MediaItem } from "@/lib/media";

/** One time someone showed a project: the picture, when, and the first thing they said about it. */
export type Take = { post: string; src: string; when: string; line: string };
const first = (s: string) => { const t = s.trim().split(/\n|(?<=[.!?])\s/)[0] ?? ""; return t.length > 90 ? `${t.slice(0, 88).trimEnd()}…` : t; };

/** Each project's pictures in the order they were posted, for sliding from the first to the latest. Only ones with two or more. */
export async function takesOf(db: Pick<SupabaseClient, "from">, ids: (string | null | undefined)[]): Promise<Record<string, Take[]>> {
  const want = [...new Set(ids.filter((x): x is string => !!x))];
  if (!want.length) return {};
  const { data } = await db.from("posts").select("id, project_id, body, created_at, media").in("project_id", want).eq("status", "visible").order("created_at").limit(300);
  const out: Record<string, Take[]> = {};
  for (const p of (data ?? []) as { id: string; project_id: string; body: string; created_at: string; media: MediaItem[] | null }[]) {
    const m = (p.media ?? []).find((x) => x.type === "image");
    if (m) (out[p.project_id] ??= []).push({ post: p.id, src: mediaUrl(m.path), when: new Date(p.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }), line: first(p.body) });
  }
  return Object.fromEntries(Object.entries(out).filter(([, t]) => t.length > 1).map(([id, t]) => [id, t.slice(-8)]));
}
