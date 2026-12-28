"use server";
import { revalidatePath } from "next/cache";
import { friendlyError } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";

export type StartResult = { ok: boolean; message: string };

// Set up a company from a work email (create_organization in supabase/school-links.sql verifies it by the
// email's domain and makes this person its admin). Someone who signed up to hire is done once it exists.
export async function startCompany(name: string, website: string, size: string, fields: string[]): Promise<StartResult> {
  const n = String(name).trim();
  if (n.length < 2 || n.length > 120) return { ok: false, message: "Enter your company's name." };
  const { supabase, user, profile } = await getViewer();
  if (!user || !profile) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("create_organization", {
    p_type: "company", p_name: n, p_website: String(website).trim(), p_location: "", p_size: String(size).slice(0, 20), p_industries: (Array.isArray(fields) ? fields : []).slice(0, 8).map(String),
  });
  if (error) return { ok: false, message: error.code === "P0001" || error.code === "42501" ? error.message : friendlyError(error) };
  const { error: e2 } = await supabase.from("profiles").update({ onboarded: true }).eq("id", user.id).eq("onboarded", false);
  if (e2) return { ok: false, message: friendlyError(e2) };
  revalidatePath("/", "layout");
  return { ok: true, message: "" };
}
