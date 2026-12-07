"use server";
import { revalidatePath } from "next/cache";
import { friendlyError } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import type { PortalState } from "@/lib/school-portal";

// Professors ask to be on their school's faculty list, and a pilot starts at one department
// (supabase/faculty-requests.sql, Linear BRA-120). The database decides who may do each; these pass
// the words along and refresh the pages that show them.
const said = (e: { code?: string; message?: string }) => (e.code === "P0001" || e.code === "42501" ? e.message ?? friendlyError(e) : friendlyError(e));
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

export async function requestFaculty(_: PortalState, form: FormData): Promise<PortalState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const unit = text(form, "unit");
  const { error } = await supabase.rpc("request_faculty", { p_title: text(form, "title"), p_evidence_url: text(form, "evidence"), p_unit: unit || null });
  if (error) return { ok: false, message: said(error) };
  revalidatePath("/school");
  return { ok: true, message: "Sent. You can start a class as soon as it's approved." };
}

export async function withdrawFacultyRequest(id: number): Promise<PortalState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("withdraw_faculty_request", { p_id: id });
  if (error) return { ok: false, message: said(error) };
  revalidatePath("/school");
  return { ok: true, message: "Withdrawn." };
}

export async function decideFacultyRequest(id: number, approve: boolean, note: string): Promise<PortalState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("decide_faculty_request", { p_id: id, p_approve: approve, p_note: note.trim().slice(0, 300) });
  if (error) return { ok: false, message: said(error) };
  revalidatePath("/school");
  revalidatePath("/admin");
  return { ok: true, message: approve ? "Approved: they're on the faculty list and can start a class." : "Declined." };
}

export async function startDepartmentPilot(_: PortalState, form: FormData): Promise<PortalState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("start_department_pilot", {
    p_domain: text(form, "domain"), p_school: text(form, "school"), p_college: text(form, "college"),
    p_department: text(form, "department"), p_chair_email: text(form, "chair"),
  });
  if (error) return { ok: false, message: said(error) };
  revalidatePath("/admin");
  return { ok: true, message: `Pilot started. ${text(form, "chair")} runs ${text(form, "department")} and decides its faculty requests from Your school.` };
}
