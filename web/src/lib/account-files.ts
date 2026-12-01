// The files a deleted account leaves behind (lib/settings.ts deleteAccount, BRA-42). Deleting the login
// cascades away the member's projects, posts and the rows that list their files (supabase/account.sql),
// but Storage keeps the files themselves. So, before the account goes, gather every file of theirs:
//   media:         their own folder, "<member id>/..." (photos, videos, avatar)
//   project-files: everything in a project they own (teammates' uploads too: the project goes with
//                  them), and everything they added to someone else's project
//   post-files:    everything attached to their posts
// and remove them once the database has deleted the account. Gathered first, removed after: if the
// database refuses (a club still to hand off), nothing is lost. Server only: it runs with the
// service key, always for the signed-in member's own id.
import type { SupabaseClient } from "@supabase/supabase-js";

export type AccountFiles = { media: string[]; "project-files": string[]; "post-files": string[] };
export type Bucket = keyof AccountFiles;

// Storage removes at most 1,000 paths per call; .in() filters go in the URL, so keep those short.
export const REMOVE_BATCH = 1000;
const IN_BATCH = 100;
const PAGE = 1000;

const chunks = <T>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
const pathsOf = (rows: { path: string | null }[] | null) => (rows ?? []).map((r) => r.path).filter((p): p is string => !!p);

// Every file to remove, plus what couldn't be read (logged by the caller; the deletion still goes ahead).
export async function gatherAccountFiles(db: SupabaseClient, uid: string): Promise<{ files: AccountFiles; problems: string[] }> {
  const problems: string[] = [];
  const note = (what: string, error: { message: string } | null) => { if (error) problems.push(`${what}: ${error.message}`); };

  // Media: the member's folder, a page at a time.
  const media: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await db.storage.from("media").list(uid, { limit: PAGE, offset });
    note("media", error);
    for (const f of data ?? []) media.push(`${uid}/${f.name}`);
    if (error || !data || data.length < PAGE) break;
  }

  const [owned, added, posted] = await Promise.all([
    db.from("projects").select("id").eq("owner_id", uid),
    db.from("project_files").select("path").eq("added_by", uid).not("path", "is", null),
    db.from("post_files").select("path").eq("added_by", uid).not("path", "is", null),
  ]);
  note("projects", owned.error);
  note("project files added", added.error);
  note("post files", posted.error);

  // Every file in the projects they own, whoever uploaded it.
  const inOwned: string[] = [];
  const ids = (owned.data ?? []).map((p: { id: string }) => p.id);
  for (const part of chunks(ids, IN_BATCH)) {
    const { data, error } = await db.from("project_files").select("path").in("project_id", part).not("path", "is", null);
    note("files in owned projects", error);
    inOwned.push(...pathsOf(data));
  }

  return {
    files: {
      media,
      "project-files": [...new Set([...inOwned, ...pathsOf(added.data)])],
      "post-files": [...new Set(pathsOf(posted.data))],
    },
    problems,
  };
}

// Removes them in batches. Returns what failed (bucket and error), empty when everything went.
export async function removeAccountFiles(db: SupabaseClient, files: AccountFiles): Promise<string[]> {
  const failed: string[] = [];
  for (const bucket of Object.keys(files) as Bucket[]) {
    for (const part of chunks(files[bucket], REMOVE_BATCH)) {
      const { error } = await db.storage.from(bucket).remove(part);
      if (error) failed.push(`${bucket} (${part.length} files): ${error.message}`);
    }
  }
  return failed;
}

export const countFiles = (files: AccountFiles) => Object.values(files).reduce((n, xs) => n + xs.length, 0);
