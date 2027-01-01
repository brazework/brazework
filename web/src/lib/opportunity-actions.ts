"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { friendlyError } from "@/lib/forge";
import { MAX_NOTE, type ProofState } from "@/lib/role-match";
import { getViewer } from "@/lib/supabase/server";

// Opportunities (supabase/opportunities.sql): the member sends signed work to an opening, or takes it back;
// the company lists an opening and says what happens next. The database checks every rule again.
type Done = { ok: boolean; message: string };
const why = (e: { code?: string; message?: string }) => (e.code === "P0001" || e.code === "42501" ? e.message ?? friendlyError(e) : friendlyError(e));
const UUID = /^[0-9a-f-]{36}$/i;

export async function sendProof(role: string, note: string, results: string[]): Promise<Done> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  if (!UUID.test(role)) return { ok: false, message: "That opening isn't here any more." };
  const { error } = await supabase.rpc("send_role_proof", { p_role: role, p_note: String(note).slice(0, MAX_NOTE), p_milestones: results.slice(0, 8).map(String) });
  if (error) return { ok: false, message: why(error) };
  revalidatePath("/opportunities"); revalidatePath("/feed");
  return { ok: true, message: "Sent. You'll hear when they read it or want to talk." };
}

export async function takeBackProof(role: string): Promise<Done> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("take_back_role_proof", { p_role: role });
  if (error) return { ok: false, message: why(error) };
  revalidatePath("/opportunities");
  return { ok: true, message: "Taken back. They can't see it any more." };
}

export async function closeQuestion(form: FormData): Promise<void> {
  const { supabase, user } = await getViewer();
  const id = String(form.get("id") ?? "");
  if (!user || !UUID.test(id)) return;
  await supabase.rpc("close_record_question", { p_id: id });
  revalidatePath(`/u/${user.id}`); revalidatePath("/feed");
}

export async function listRole(_: Done, form: FormData): Promise<Done> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const id = String(form.get("role") ?? ""), on = form.get("listed") !== "off";
  const { error } = await supabase.rpc("set_role_listing", { p_role: id, p_listed: on, p_about: String(form.get("about") ?? ""), p_place: String(form.get("place") ?? ""), p_kind: String(form.get("kind") ?? "job") });
  if (error) return { ok: false, message: why(error) };
  revalidatePath(`/employers/roles/${id}`);
  return { ok: true, message: on ? "Builders can see this now, and send you signed work." : "Builders can't see this any more." };
}

export async function markSeen(ids: string[]): Promise<void> {
  const { supabase, user } = await getViewer();
  if (!user) return;
  await Promise.all(ids.slice(0, 50).filter((x) => UUID.test(x)).map((id) => supabase.rpc("move_role_proof", { p_id: id, p_state: "seen" satisfies ProofState })));
}

export async function answerProof(id: string, role: string, person: string, state: "talking" | "closed"): Promise<Done> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("move_role_proof", { p_id: id, p_state: state });
  if (error) return { ok: false, message: why(error) };
  revalidatePath(`/employers/roles/${role}`);
  if (state === "talking" && UUID.test(person)) redirect(`/messages/new?to=${person}`);
  return { ok: true, message: "Saved. They'll see you went another way." };
}
