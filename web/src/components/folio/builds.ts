import type { Look } from "@/app/(app)/feed/look";
import { mediaUrl, type MediaItem } from "@/lib/media";
import type { Result, Skill } from "@/lib/portfolio";

/** One thing that happened on a build, in the person's own words or a signer's. */
export type Moment = { id: string; at: string; when: string; build: string; title: string; kind: "update" | "signed" | "waiting"; text: string; by: string; look: Look | null; href: string };
export type Build = { id: string; title: string; summary: string; tools: string[]; done: boolean; looks: Look[]; signed: Result[]; waiting: { id: string; title: string }[]; hidden: boolean };
export type Shown = Skill & { build: string | null };
export type Who = { id: string; name: string; first: string; last: string; headline: string; line: string; bio: string; photo: string | null; signed: number; people: number };

type Post = { id: string; body: string; created_at: string; project_id?: string | null; media?: unknown };
type Mile = { id: string; title: string; detail: string; project_id: string; status: string; achieved_on: string; reviewed_at?: string | null; private?: boolean };
const day = (at: string) => new Date(at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const picture = (p: Post): Look | null => { const m = ((p.media ?? []) as MediaItem[]).find((x) => x.type === "image"); return m ? { kind: "image", name: "Photo", src: mediaUrl(m.path) } : null; };

/** Everything a portfolio draws from, out of what the page already read as whoever is looking. */
export function buildsOf(x: { projects: { id: string; title: string; summary: string; tools?: string[]; status: string; private: boolean }[]; looks: Record<string, Look>; posts: Post[]; milestones: Mile[]; results: Result[]; projectOf: Map<string, string>; own: boolean }): { builds: Build[]; moments: Moment[] } {
  const posts = x.posts.filter((p) => p.project_id), signed = new Map(x.results.map((r) => [r.id, r]));
  const builds = x.projects.map((p): Build => {
    const mine = posts.filter((q) => q.project_id === p.id), photos = mine.flatMap((q) => picture(q) ?? []), first = x.looks[p.id];
    const looks = [...photos, ...(first ? [first] : [])].filter((l, i, all) => all.findIndex((o) => o.src === l.src) === i).slice(0, 5);
    return { id: p.id, title: p.title, summary: p.summary.trim() === p.title.trim() ? "" : p.summary, tools: p.tools ?? [], done: p.status === "completed", hidden: p.private, looks,
      signed: x.results.filter((r) => x.projectOf.get(r.id) === p.id), waiting: x.own ? x.milestones.filter((m) => m.project_id === p.id && m.status === "pending").map((m) => ({ id: m.id, title: m.title })) : [] };
  });
  const by = new Map(builds.map((b) => [b.id, b]));
  const moments: Moment[] = [
    ...posts.flatMap((p): Moment[] => { const b = by.get(p.project_id!); return b ? [{ id: p.id, at: p.created_at, when: day(p.created_at), build: b.id, title: b.title, kind: "update", text: p.body.trim(), by: "", look: picture(p) ?? b.looks[0] ?? null, href: `/post/${p.id}` }] : []; }),
    ...x.milestones.flatMap((m): Moment[] => { const b = by.get(m.project_id), r = signed.get(m.id); const wait = x.own && m.status === "pending"; if (!b || (!r && !wait)) return []; const at = m.reviewed_at ?? `${m.achieved_on}T12:00:00Z`;
      return [{ id: m.id, at, when: day(at), build: b.id, title: b.title, kind: r ? "signed" : "waiting", text: m.title, by: r ? [r.by, r.role].filter(Boolean).join(", ") : "", look: b.looks[0] ?? null, href: `/projects/${b.id}` }]; }),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return { builds, moments };
}
