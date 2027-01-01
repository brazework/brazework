// A build's workspace and the log that writes itself (supabase/build-workspace.sql). Pure, so the rules are tested on
// their own (tests/build-workspace.test.ts): what the next step is when nobody has written one, and how what landed on
// GitHub reads as an update. Nothing here makes anything up: every word is theirs, or a commit's.

export type NoteKind = "plan" | "broke" | "decided" | "next" | "did";
export type BuildNote = { id: string; kind: NoteKind; body: string; state: "open" | "done" | "dropped"; via: string; created_at: string; done_at: string | null };
export const NOTE_KINDS = ["next", "broke", "decided", "plan"] as const;
export type AddKind = (typeof NOTE_KINDS)[number];

export type ProgressItem = { kind: string; title: string; url?: string; by?: string; at?: string; file?: number };
export type Progress = { project_id: string; project_title: string; body: string; broke: string[]; decided: string[]; plan: string[]; next: string; assisted: boolean; items: ProgressItem[] };

const str = (v: unknown) => (typeof v === "string" ? v : "");
const lines = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()) : []);

/** A draft's payload, whatever shape it came in. */
export function progressOf(p: Record<string, unknown>): Progress {
  const items = (Array.isArray(p.items) ? p.items : []).filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    .map((x) => ({ kind: str(x.kind), title: str(x.title), ...(/^https:\/\//.test(str(x.url)) && { url: str(x.url) }), ...(str(x.by) && { by: str(x.by) }), ...(str(x.at) && { at: str(x.at) }), ...(Number.isInteger(x.file) && { file: x.file as number }) }))
    .filter((x) => x.title);
  return { project_id: str(p.project_id), project_title: str(p.project_title), body: str(p.body), broke: lines(p.broke), decided: lines(p.decided), plan: lines(p.plan), next: str(p.next), assisted: p.assisted === true, items };
}

export type Next = { text: string; from: "next" | "broke" | "plan"; note: BuildNote };
const newest = (a: BuildNote, b: BuildNote) => Date.parse(b.created_at) - Date.parse(a.created_at);
/** The one next step: what they wrote, else the latest thing still broken, else the first thing left on the plan. */
export function nextUp(notes: BuildNote[]): Next | null {
  const open = notes.filter((n) => n.state === "open"), of = (k: NoteKind) => open.filter((n) => n.kind === k).sort(newest);
  const note = of("next")[0] ?? of("broke")[0] ?? of("plan").at(-1);
  return note ? { text: note.body, from: note.kind as Next["from"], note } : null;
}

/** A commit, pull request or release without GitHub's own wording around it. Null for a merge's own commit. */
export function plainTitle(i: ProgressItem): string | null {
  const t = i.title.replace(/^Merged #\d+:\s*/, "").replace(/^\d+ commits? to [^:]+:\s*/, "").trim();
  return !t || /^Merge (pull request|branch|remote-tracking)/i.test(t) ? null : t;
}
const PHOTO = /\.(jpe?g|png|webp|gif|heic|avif)$/i, VIDEO = /\.(mp4|mov|webm)$/i;
const some = (n: number, one: string) => (n ? [`${n === 1 ? "a" : n} new ${one}${n === 1 ? "" : "s"}`] : []);
export const joined = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** What landed, as an update ready to change: the work's own titles, a line each, then how many files came with it. */
export function wordsFor(items: ProgressItem[]): string {
  const work = [...new Map(items.filter((i) => ["push", "pr_merged", "release"].includes(i.kind)).flatMap((i) => { const t = plainTitle(i); return t ? [[t.toLowerCase(), t] as const] : []; })).values()];
  const files = items.filter((i) => i.kind === "file"), photos = files.filter((f) => PHOTO.test(f.title)).length, videos = files.filter((f) => VIDEO.test(f.title)).length;
  const came = joined([...some(photos, "photo"), ...some(videos, "video"), ...some(files.length - photos - videos, "file")]);
  const shown = work.slice(0, 5), more = work.length - shown.length;
  return [...shown, ...(more ? [`And ${more} more ${more === 1 ? "change" : "changes"}.`] : []), ...(came ? [`${came[0].toUpperCase()}${came.slice(1)}.`] : [])].join("\n");
}

/** Where a draft came from, said plainly. An AI tool's draft always says so. */
export const cameFrom = (via: string, assisted: boolean) => (assisted ? (via === "Torch" ? "Drafted by Torch" : `AI-assisted, from ${via}`) : via === "GitHub" ? "From your GitHub" : "From your files");

/** "today", "yesterday", "4 days ago", "3 weeks ago": how long since they were last here. */
export function ago(at: number, now: number): string {
  const d = Math.floor((now - at) / 864e5);
  return d < 1 ? "today" : d === 1 ? "yesterday" : d < 14 ? `${d} days ago` : d < 60 ? `${Math.floor(d / 7)} weeks ago` : `${Math.floor(d / 30)} months ago`;
}
