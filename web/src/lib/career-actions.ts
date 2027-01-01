"use server";
import { revalidatePath } from "next/cache";
import { MAX_INTRO_NOTE } from "@/lib/career";
import { friendlyError } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";

// The career engine's buttons (supabase/career.sql). The database checks every rule again. Nothing here sends a
// message: the member sends it themselves, and tells us they did.
type Done = { ok: boolean; message: string };
const UUID = /^[0-9a-f-]{36}$/i;
const why = (e: { code?: string; message?: string }) => (e.code === "P0001" ? e.message ?? friendlyError(e) : friendlyError(e));
const refresh = () => { revalidatePath("/opportunities"); revalidatePath("/feed"); };

export async function markMove(done: boolean): Promise<Done> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("finish_career_move", { p_done: done });
  if (error) return { ok: false, message: why(error) };
  refresh();
  return { ok: true, message: "" };
}
export async function markIntroSent(id: string, note: string): Promise<Done> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  if (!UUID.test(id)) return { ok: false, message: "That message isn't here any more." };
  const { error } = await supabase.rpc("send_career_intro", { p_id: id, p_note: String(note).slice(0, MAX_INTRO_NOTE) });
  if (error) return { ok: false, message: why(error) };
  refresh();
  return { ok: true, message: "" };
}
export async function dropIntro(id: string): Promise<Done> {
  const { supabase, user } = await getViewer();
  if (!user || !UUID.test(id)) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("drop_career_intro", { p_id: id });
  if (error) return { ok: false, message: why(error) };
  refresh();
  return { ok: true, message: "" };
}

/** Whoever opened the link, signed in or not. */
export async function introOpened(token: string): Promise<void> {
  if (!UUID.test(token)) return;
  const { supabase } = await getViewer();
  await supabase.rpc("open_career_intro", { p_token: token });
}
export async function answerIntro(token: string, yes: boolean, name: string, email: string, words: string): Promise<Done> {
  if (!UUID.test(token)) return { ok: false, message: "This link isn't working any more." };
  const { supabase } = await getViewer();
  const { error } = await supabase.rpc("answer_career_intro", { p_token: token, p_yes: yes, p_name: String(name).slice(0, 80), p_email: String(email).slice(0, 254), p_words: String(words).slice(0, 600) });
  return error ? { ok: false, message: why(error) } : { ok: true, message: "" };
}
