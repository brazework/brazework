"use server";
import { friendlyError } from "@/lib/forge";
import { NOTE_KINDS, type AddKind, type BuildNote } from "@/lib/build-workspace";
import { getViewer } from "@/lib/supabase/server";

// A build's workspace (supabase/build-workspace.sql). The database decides who may write: only the people building it.
type Done<T = object> = { ok: boolean; message: string } & Partial<T>;
const ID = /^[A-Za-z0-9_-]{1,64}$/, UUID = /^[0-9a-f-]{36}$/i;
const why = (e: { message?: string; code?: string }) => (e.code === "P0001" || e.code === "42501" ? e.message ?? friendlyError(e) : friendlyError(e));
const COLS = "id, kind, body, state, via, created_at, done_at";

async function run<T>(f: (db: Awaited<ReturnType<typeof getViewer>>["supabase"]) => Promise<Done<T>>): Promise<Done<T>> {
  try {
    const { supabase, user } = await getViewer();
    return user ? await f(supabase) : ({ ok: false, message: "Log in again." } as Done<T>);
  } catch { return { ok: false, message: "That didn't go through. Try again." } as Done<T>; }
}

export async function addNote(project: string, kind: AddKind, body: string): Promise<Done<{ note: BuildNote }>> {
  const text = String(body).trim();
  if (!ID.test(project) || !NOTE_KINDS.includes(kind) || !text) return { ok: false, message: "Write something first." };
  return run<{ note: BuildNote }>(async (db) => {
    const { data: id, error } = await db.rpc("add_build_note", { p_project: project, p_kind: kind, p_body: text.slice(0, 600) });
    if (error) return { ok: false, message: why(error) };
    const { data } = await db.from("build_notes").select(COLS).eq("id", id as string).maybeSingle();
    return data ? { ok: true, message: "", note: data as BuildNote } : { ok: false, message: "That didn't save. Try again." };
  });
}
export async function setNote(id: string, done: boolean): Promise<Done> {
  if (!UUID.test(id)) return { ok: false, message: "That note isn't yours." };
  return run(async (db) => { const { error } = await db.rpc("set_build_note", { p_id: id, p_done: done === true }); return error ? { ok: false, message: why(error) } : { ok: true, message: "" }; });
}
export async function removeNote(id: string): Promise<Done> {
  if (!UUID.test(id)) return { ok: false, message: "That note isn't yours." };
  return run(async (db) => { const { data, error } = await db.rpc("remove_build_note", { p_id: id }); return error || data !== true ? { ok: false, message: error ? why(error) : "Only whoever wrote that, or the owner, can remove it." } : { ok: true, message: "" }; });
}

export type Keep = { next: string; broke: string[]; decided: string[]; plan: string[] };
/** Put a waiting draft on the log, or keep it between the people building it. Nothing else shares it. */
export async function decideProgress(id: string, body: string, keep: Keep, share: boolean): Promise<Done<{ url: string }>> {
  if (!UUID.test(id)) return { ok: false, message: "That draft isn't yours." };
  return run<{ url: string }>(async (db) => {
    const { data, error } = await db.rpc("approve_progress", { p_id: id, p_body: String(body).slice(0, 3000), p_notes: keep, p_share: share === true });
    if (error) return { ok: false, message: why(error) };
    return { ok: true, message: share ? "It's on your log." : "Kept in your workspace. Only the people building it see it.", url: (data as { url: string }).url };
  });
}
