import { askPhotos } from "@/lib/ask-photos";
import { copilotEnabled } from "@/lib/copilot";
import { dbFeatures } from "@/lib/db-features";
import { loadGoal } from "@/lib/goal-load";
import type { MediaItem } from "@/lib/media";
import { myOutside } from "@/lib/outside-load";
import { loadRecordFacts } from "@/lib/record-facts";
import { kindOfFile } from "@/lib/project-file-types";
import { getViewer } from "@/lib/supabase/server";
import { enough, fitsOf, parseWork, tableOf, workPrint, workPrompt, WORK_FORMAT, WORK_SYSTEM, type Fit, type Found, type OpenNeed, type Work } from "@/lib/torch-work";
import { askTorchJson } from "@/lib/torch-json";

const WORDS = /\.(txt|md|csv|ino|py|c|h|cpp|js|ts|m|json|ipynb|sql|yaml|yml|toml)$/i;

/** Reads one of your own projects as you: its words, its photos and the start of its plain text files. */
async function readProject(id: string): Promise<{ work: Work; paths: string[]; /** Photos added as files, in the project's own storage. */ stored: string[] } | null> {
  const { supabase: db, user } = await getViewer(), f = await dbFeatures();
  if (!user) return null;
  const [{ data: p }, { data: d }, { data: posts }, { data: files }] = await Promise.all([
    db.from("projects").select(`title, summary${f.projectTools ? ", tools" : ""}`).eq("id", id).eq("owner_id", user.id).maybeSingle(),
    db.from("project_details").select("details").eq("project_id", id).maybeSingle(),
    db.from("posts").select("body, media").eq("project_id", id).eq("author_id", user.id).eq("status", "visible").order("created_at", { ascending: false }).limit(6),
    f.projectFiles ? db.from("project_files").select("name, path, size").eq("project_id", id).eq("added_by", user.id).eq("kind", "file").order("created_at", { ascending: false }).limit(20) : Promise.resolve({ data: [] }),
  ]);
  if (!p) return null;
  const x = p as unknown as { title: string; summary: string; tools?: string[] | null }, shown = (posts ?? []) as { body: string; media: MediaItem[] | null }[];
  const text = await Promise.all(((files ?? []) as { name: string; path: string | null; size: number }[]).filter((y) => y.path && WORDS.test(y.name) && y.size < 2_000_000).slice(0, 3).map(async (y) => {
    const { data } = await db.storage.from("project-files").download(y.path!), all = data ? (await data.text()).replace(/\u0000/g, "") : "";
    return { name: y.name.slice(0, 80), text: (/\.csv$/i.test(y.name) && tableOf(all)) || all.slice(0, 1400) };
  }));
  const paths = shown.flatMap((s) => (s.media ?? []).filter((m) => m.type === "image").map((m) => m.path)).slice(0, 3);
  const stored = ((files ?? []) as { name: string; path: string | null; size: number }[]).filter((y) => y.path && kindOfFile(y.name) === "image" && y.size < 5_000_000).map((y) => y.path!).slice(0, 3 - paths.length);
  return { paths, stored, work: { title: x.title, summary: x.summary ?? "", details: (d as { details?: string } | null)?.details ?? "", tools: x.tools ?? [], posts: shown.map((s) => s.body), photos: [...paths, ...stored], files: text.filter((t) => t.text.trim()) } };
}

/** What this work fits right now: companies here, then openings, then other ways forward. No model is asked. */
async function fitSources() {
  const { supabase: db, user, profile } = await getViewer(), f = await dbFeatures();
  if (!user) return null;
  const goal = await loadGoal(db, user.id).catch(() => null);
  const [{ data: needs }, out] = await Promise.all([
    f.matches ? db.rpc("open_needs") : Promise.resolve({ data: [] }),
    loadRecordFacts(db, user.id).then((facts) => myOutside(db, user.id, goal, facts, { type: profile?.account_type, field: profile?.field ?? "" })).catch(() => ({ open: [], ways: [] })),
  ]);
  return { needs: (needs ?? []) as OpenNeed[], open: out.open, ways: out.ways };
}
/** Worked out again each time it's shown, from what the project says now: an opening that closed, or words since changed, never linger. */
export async function freshFits(ids: string[]): Promise<Record<string, Fit[]>> {
  const { supabase: db, user } = await getViewer();
  if (!user || !ids.length) return {};
  const [from, { data: ps }, { data: ds }, { data: posts }] = await Promise.all([fitSources(),
    db.from("projects").select("id, title, summary").in("id", ids).eq("owner_id", user.id), db.from("project_details").select("project_id, details").in("project_id", ids),
    db.from("posts").select("project_id, body").in("project_id", ids).eq("author_id", user.id).eq("status", "visible").limit(60)]);
  if (!from) return {};
  return Object.fromEntries(((ps ?? []) as { id: string; title: string; summary: string | null }[]).map((p) => [p.id, fitsOf([p.title, p.summary ?? "", ...((ds ?? []) as { project_id: string; details: string | null }[]).filter((d) => d.project_id === p.id).map((d) => d.details ?? ""), ...((posts ?? []) as { project_id: string; body: string }[]).filter((x) => x.project_id === p.id).map((x) => x.body)].join("\n"), from)]));
}

/** Torch reads a project and leaves its drafts (supabase/torch-work.sql). Never for the same work twice, and at most a few a day. */
export async function torchReads(id: string): Promise<"read" | "nothing" | "off" | "failed"> {
  if (!(await dbFeatures()).torchWork || !(await copilotEnabled())) return "off";
  const got = await readProject(id);
  if (!got || (!enough(got.work) && !got.work.photos.length)) return "nothing";
  const { supabase: db } = await getViewer(), { work } = got;
  const { data: mine, error } = await db.rpc("take_torch_work", { p_project: id, p_print: workPrint(work) });
  if (error || !mine) return "nothing";
  let tin = 0, tout = 0;
  const save = (found: Found | null) => db.rpc("save_torch_work", { p_project: id, p_found: found, p_in: tin, p_out: tout });
  try {
    const photos = await askPhotos(work.photos.map((path) => ({ type: "image" as const, path })), async (path) => (await db.storage.from(got.stored.includes(path) ? "project-files" : "media").download(path)).data);
    const raw = await askTorchJson({ system: WORK_SYSTEM, user: [...photos, { type: "text", text: workPrompt(work) }], format: WORK_FORMAT, max: 2500, timeout: 45_000, spent: (a, b) => { tin += a; tout += b; } });
    const said = parseWork(raw, work);
    await save(said ? { ...said, fits: [], photos: photos.length } : null);
    return said ? "read" : "failed";
  } catch (e) {
    console.error("[torch] reading a project failed", e instanceof Error ? e.name : "error");
    await save(null);
    return "failed";
  }
}
