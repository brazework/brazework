"use server";
import { revalidatePath } from "next/cache";
import { friendlyError } from "@/lib/forge";
import { isRef } from "@/lib/outside";
import { outsideOpening } from "@/lib/outside-load";
import { wayBy } from "@/lib/ways";
import { getViewer } from "@/lib/supabase/server";

// The lineup's buttons (supabase/lineup.sql). What's kept is read again from the company's own board, never taken from the page.
type Done = { ok: boolean; message: string };
const end = (error: { code?: string; message?: string } | null): Done => {
  if (error) return { ok: false, message: error.code === "P0001" ? error.message ?? friendlyError(error) : friendlyError(error) };
  revalidatePath("/opportunities");
  return { ok: true, message: "" };
};

export async function lineUp(ref: string): Promise<Done> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const at = isRef(ref), item = wayBy(String(ref)) ?? (at && (await outsideOpening(at.board, at.id)));
  if (!item) return { ok: false, message: "That opening isn't on their site any more." };
  return end((await supabase.rpc("line_up", { p_ref: ref, p_item: item })).error);
}
export async function takeOff(ref: string): Promise<Done> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  return end((await supabase.rpc("leave_lineup", { p_ref: ref })).error);
}
export async function markApplied(ref: string, applied: boolean): Promise<Done> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  return end((await supabase.rpc("mark_applied", { p_ref: ref, p_applied: applied })).error);
}
