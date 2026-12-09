"use server";
import { revalidatePath } from "next/cache";
import { friendlyError } from "@/lib/forge";
import { sendWorkCheck, type SendState } from "@/lib/work-check-send";
import { myCompany } from "./company";

// The Checks page's two actions (BRA-133). The database checks who may (send_work_check and
// withdraw_work_check: a verified company's admins, their own checks only); these only say why not.
const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

export async function sendCheck(_: SendState, form: FormData): Promise<SendState> {
  const { viewer, company, on } = await myCompany();
  if (!viewer.user) return { ok: false, message: "Log in again." };
  if (!company || !on) return { ok: false, message: "Work checks open once your company is verified." };
  const email = str(form.get("email"));
  const role = str(form.get("role"));
  if (!email) return { ok: false, message: "Add the applicant's email." };
  if (role.length < 2) return { ok: false, message: "Name the role, in a few words." };
  const res = await sendWorkCheck(viewer, company.id, email, role);
  if (res.ok) revalidatePath("/org/checks");
  return res;
}

export async function withdrawCheck(id: string): Promise<SendState> {
  const { viewer } = await myCompany();
  if (!viewer.user) return { ok: false, message: "Log in again." };
  const { error } = await viewer.supabase.rpc("withdraw_work_check", { p_id: id });
  if (error) return { ok: false, message: error.code === "P0001" || error.code === "42501" ? error.message : friendlyError(error) };
  revalidatePath("/org/checks");
  return { ok: true, message: "Withdrawn. The link no longer works." };
}
