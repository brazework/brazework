"use server";
import { revalidatePath } from "next/cache";
import { friendlyError } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";

// Campus admins' actions (supabase/campus-admins.sql, Linear BRA-7): colleges and departments, who runs
// each, and where classes and clubs sit. The database decides who may do each (delegation only goes
// down); these pass the words along and refresh Your school.
export type CampusState = { ok: boolean; message: string };

const said = (e: { code?: string; message?: string }) => (e.code === "P0001" || e.code === "42501" ? e.message ?? friendlyError(e) : friendlyError(e));
const unit = (v: FormDataEntryValue | null) => { const s = String(v ?? ""); return s === "" || s === "campus" ? null : s; };

export async function addUnit(_: CampusState, form: FormData): Promise<CampusState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2) return { ok: false, message: "Give it a name." };
  const parent = unit(form.get("parent"));
  const { error } = await supabase.rpc("add_school_unit", { p_domain: String(form.get("domain") ?? ""), p_parent: parent, p_name: name });
  if (error) return { ok: false, message: said(error) };
  revalidatePath("/school");
  return { ok: true, message: `${parent ? "Department" : "College"} added: ${name}.` };
}

export async function removeUnit(id: string): Promise<CampusState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("remove_school_unit", { p_id: id });
  if (error) return { ok: false, message: said(error) };
  revalidatePath("/school");
  return { ok: true, message: "Removed." };
}

export async function addPerson(_: CampusState, form: FormData): Promise<CampusState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const email = String(form.get("email") ?? "").trim();
  const role = form.get("role") === "admin" ? "admin" : "viewer";
  if (!email.includes("@")) return { ok: false, message: "Enter their school email." };
  const { error } = await supabase.rpc("add_school_admin", { p_domain: String(form.get("domain") ?? ""), p_unit: unit(form.get("unit")), p_email: email, p_role: role });
  if (error) return { ok: false, message: said(error) };
  revalidatePath("/school");
  return { ok: true, message: `${email} added as ${role === "admin" ? "an admin" : "view-only"}.` };
}

export async function removePerson(domain: string, unitId: string | null, uid: string): Promise<CampusState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("remove_school_admin", { p_domain: domain, p_unit: unitId, p_uid: uid });
  if (error) return { ok: false, message: said(error) };
  revalidatePath("/school");
  return { ok: true, message: "Removed." };
}

export async function placeItem(kind: "club" | "class", id: string, unitId: string | null): Promise<CampusState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc(kind === "club" ? "place_club" : "place_class", { p_cid: id, p_unit: unitId });
  if (error) return { ok: false, message: said(error) };
  revalidatePath("/school");
  return { ok: true, message: "Moved." };
}

// Let department chairs decide the club requests placed in their department (campus admins only).
export async function setChairsVerify(domain: string, on: boolean): Promise<CampusState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("set_chairs_verify", { p_domain: domain, p_on: on });
  if (error) return { ok: false, message: said(error) };
  revalidatePath("/school");
  return { ok: true, message: on ? "Department chairs can now verify clubs placed in their department." : "Only the dean's office verifies clubs now." };
}
