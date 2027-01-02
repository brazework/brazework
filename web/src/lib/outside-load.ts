import { cacheLife } from "next/cache";
import { dbFeatures } from "@/lib/db-features";
import type { Goal } from "@/lib/goals";
import { BOARDS, choose, inOrder, readPost, refOf, technical, trendingFor, whatYouHave, whoYouAre, type Have, type Kept, type Outside, type Post } from "@/lib/outside";
import type { BrainFact } from "@/lib/record-brain";
import { waysFor } from "@/lib/ways";
import type { WorkKind } from "@/lib/work-kinds";
import type { createClient } from "@/lib/supabase/server";

// Reads companies' openings from Greenhouse's public job board API, which needs no account or key. Only the board's name
// goes out: nothing about the member does. Lists are shared by everyone and kept for hours, so a page view rarely waits.
type DB = Awaited<ReturnType<typeof createClient>>;
const API = "https://boards-api.greenhouse.io/v1/boards";
const get = async (path: string) => {
  // A board's name and a job's number, nothing else, so the request can only ever go to that board.
  if (!/^[a-z0-9][a-z0-9_-]{0,80}\/jobs(\/\d{1,12})?$/i.test(path)) throw new Error("board name");
  const res = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(12_000) });
  if (!res.ok) throw new Error(`board ${res.status}`);
  return res.json() as Promise<unknown>;
};
const https = (u: unknown) => (typeof u === "string" && u.startsWith("https://") && u.length <= 500 ? u : "");

async function board(id: string): Promise<Post[]> {
  "use cache";
  cacheLife("hours");
  const d = (await get(`${id}/jobs`)) as { jobs?: { id: number; title: string; location?: { name?: string }; absolute_url: string; updated_at: string }[] };
  return (d.jobs ?? []).filter((j) => technical(j.title) && https(j.absolute_url))
    .map((j) => ({ id: String(j.id), board: id, title: j.title.replace(/\s+/g, " ").trim().slice(0, 140), place: (j.location?.name ?? "").trim().slice(0, 80), url: https(j.absolute_url), updated: j.updated_at }))
    .sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 1500);
}
async function posting(p: Post): Promise<Outside> {
  "use cache";
  cacheLife("days");
  const d = (await get(`${p.board}/jobs/${p.id}`)) as { content?: string; application_deadline?: string | null };
  return readPost(p, d.content ?? "", d.application_deadline ?? null);
}
// Thrown outside the cache, so one slow board is asked again next time and never takes the page down.
const settled = async <T>(xs: Promise<T>[]) => (await Promise.allSettled(xs)).flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
const off = () => process.env.OUTSIDE_OPENINGS === "off";

export async function outsideOpening(b: string, id: string): Promise<Outside | null> {
  if (off()) return null;
  const p = (await board(b).catch(() => [])).find((x) => x.id === id);
  return p ? posting(p).catch(() => null) : null;
}

export type Openings = { open: Outside[]; ways: Outside[]; lineup: Kept[]; have: Have; /** The kinds of work they do (lib/work-kinds.ts). */ mine: WorkKind[]; companies: number; /** What the postings nearest the goal ask for most, counted. */ trending: { skill: string; n: number }[] };
export async function myOutside(db: DB, uid: string, goal: Goal | null, facts: BrainFact[], me: { type: "student" | "professional" | null | undefined; field: string }): Promise<Openings> {
  const f = await dbFeatures();
  const [{ data: projects }, { data: kept }, boards] = await Promise.all([
    db.from("projects").select(`title, summary${f.projectTools ? ", tools" : ""}`).eq("owner_id", uid).limit(60),
    f.lineup ? db.from("opening_lineup").select("ref, item, state").eq("uid", uid).order("added_at") : { data: [] },
    off() ? [] : settled(BOARDS.map((b) => board(b.id))),
  ]);
  const have = whatYouHave(facts, ((projects ?? []) as unknown as { title: string; summary: string; tools?: string[] }[]).map((p) => ({ ...p, tools: p.tools ?? [] })));
  const lineup = ((kept ?? []) as { ref: string; item: Outside; state: Kept["state"] }[]).map((k) => ({ ...k.item, ref: k.ref, state: k.state }));
  const open = await settled(choose(boards.flat(), goal, { ...me, have }).map(posting));
  const ways = waysFor(goal, me.type, have, new Date().toISOString().slice(0, 10)).filter((w) => !lineup.some((l) => l.ref === w.ref));
  return { ways, open: inOrder(open.filter((o) => !lineup.some((l) => l.ref === refOf(o))), have), lineup, have, mine: whoYouAre(goal, me.field, have), companies: boards.filter((b) => b.length).length, trending: trendingFor(boards.flat(), goal, me) };
}
