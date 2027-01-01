"use server";
import { revalidatePath } from "next/cache";
import { friendlyError } from "@/lib/forge";
import type { Said } from "@/lib/intros";
import { getViewer } from "@/lib/supabase/server";

// The buttons on an introduction. Every rule is checked again in supabase/torch-introductions.sql.
type Done = { ok: boolean; message: string; id?: string };
const end = (e: { code?: string; message?: string } | null, id?: string | null): Done => {
  if (e) return { ok: false, message: e.code === "P0001" || e.code === "42501" ? e.message ?? friendlyError(e) : friendlyError(e) };
  for (const p of ["/opportunities", "/employers/matches", "/messages"]) revalidatePath(p);
  return { ok: true, message: "", id: id ?? undefined };
};
const rpc = async (fn: string, args: Record<string, unknown>) => { const { data, error } = await (await getViewer()).supabase.rpc(fn, args); return end(error, typeof data === "string" ? data : null); };

export const putMeForward = async (need: string, note: string, results: string[]) => rpc("put_me_forward", { p_need: String(need), p_note: String(note), p_results: results.map(String).slice(0, 6) });
export const answerIntro = async (id: string, side: "person" | "company", yes: boolean) => rpc(side === "person" ? "answer_match" : "answer_offer", { p_id: String(id), p_yes: !!yes });
export const offerTimes = async (id: string, times: string[]) => rpc("offer_times", { p_id: String(id), p_times: times.map(String).slice(0, 3) });
export const pickTime = async (id: string, time: string) => rpc("pick_time", { p_id: String(id), p_time: String(time) });
export const sayWhatHappened = async (id: string, what: Said) => rpc("say_what_happened", { p_id: String(id), p_what: String(what) });
