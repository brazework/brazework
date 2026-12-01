"use server";
import { revalidatePath } from "next/cache";
import { friendlyError } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { savedFrom } from "@/lib/talent-alert";

// Saved searches on /talent (supabase/talent-alerts.sql). The database checks the admin and the
// filters again; these only turn its errors into plain words.
export type SavedState = { ok: boolean; message: string };
const reason = (e: { message?: string; code?: string }) => (e.code === "P0001" || e.code === "42501" ? e.message ?? friendlyError(e) : friendlyError(e));

export async function saveSearch(params: Record<string, string>, name: string): Promise<SavedState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const filters = savedFrom(params);
  if (!filters) return { ok: false, message: "Search for something or pick a filter first." };
  const { error } = await supabase.rpc("save_talent_search", { p_name: name.trim().slice(0, 80), p_filters: filters });
  if (error) return { ok: false, message: reason(error) };
  revalidatePath("/talent");
  return { ok: true, message: "Saved. You'll get new signed work for it on Fridays." };
}

export async function setAlert(id: string, on: boolean): Promise<SavedState> {
  const { supabase } = await getViewer();
  const { error } = await supabase.rpc("set_talent_alert", { p_id: id, p_on: on });
  if (error) return { ok: false, message: reason(error) };
  revalidatePath("/talent");
  return { ok: true, message: on ? "Friday email on." : "Friday email off." };
}

export async function removeSearch(id: string): Promise<SavedState> {
  const { supabase } = await getViewer();
  const { error } = await supabase.rpc("delete_talent_search", { p_id: id });
  if (error) return { ok: false, message: reason(error) };
  revalidatePath("/talent");
  return { ok: true, message: "Removed." };
}
