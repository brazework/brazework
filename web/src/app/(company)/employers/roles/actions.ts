"use server";
import { revalidatePath } from "next/cache";
import { friendlyError } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";

export async function closeRole(id: string): Promise<{ ok: boolean; message: string }> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("close_role", { p_role: id });
  if (error) return { ok: false, message: ["P0001", "42501"].includes(error.code ?? "") ? error.message : friendlyError(error) };
  revalidatePath("/org");
  revalidatePath(`/employers/roles/${id}`);
  return { ok: true, message: "Role closed." };
}
