"use server";
import { revalidatePath } from "next/cache";
import { env } from "@/lib/env";
import { friendlyError } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";

type Made = { ok: true; id: string; url: string } | { ok: false; message: string };
const why = (e: { code?: string; message?: string }) => (e.code === "P0001" ? e.message ?? friendlyError(e) : friendlyError(e));

/** Make a card for your own public project. It's a link only you have until you send it. */
export async function makeCard(x: { project: string; photo: string; for: string; note: string; look: "light" | "dark"; explained: boolean }): Promise<Made> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { data, error } = await supabase.rpc("make_card", { p_project: String(x.project).slice(0, 80), p_photo: String(x.photo).slice(0, 300), p_for: String(x.for).slice(0, 80), p_note: String(x.note).slice(0, 280), p_look: x.look === "dark" ? "dark" : "light", p_explained: !!x.explained });
  if (error || typeof data !== "string") return { ok: false, message: error ? why(error) : "That didn't work. Try again." };
  revalidatePath("/work/receipts");
  return { ok: true, id: data, url: `${env.siteUrl.replace(/\/$/, "")}/w/${data}` };
}
/** Turn a card's link off, or back on. */
export async function turnCard(id: string, on: boolean): Promise<{ ok: boolean; message: string }> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("turn_card", { p_id: String(id).slice(0, 64), p_on: !!on });
  if (!error) revalidatePath("/work/receipts");
  return error ? { ok: false, message: why(error) } : { ok: true, message: "" };
}
