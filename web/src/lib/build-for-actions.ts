"use server";
import { redirect } from "next/navigation";
import { startFor } from "@/lib/build-for";
import { addNote } from "@/lib/build-workspace-actions";
import { isRef, whatYouHave } from "@/lib/outside";
import { outsideOpening } from "@/lib/outside-load";
import { startProject } from "@/lib/projects";
import { loadRecordFacts } from "@/lib/record-facts";
import { getViewer } from "@/lib/supabase/server";
import { wayBy } from "@/lib/ways";

/** "Build something for this": a private project with what they look for in its plan. Pressed twice, it opens the one you have. */
export async function buildFor(ref: string): Promise<{ ok: boolean; message: string }> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const at = isRef(String(ref)), o = wayBy(String(ref)) ?? (at && (await outsideOpening(at.board, at.id)));
  if (!o) return { ok: false, message: "That opening isn't on their site any more." };
  const s = startFor(o, whatYouHave(await loadRecordFacts(supabase, user.id), []));
  const { data: had } = await supabase.from("projects").select("id").eq("owner_id", user.id).eq("title", s.title).limit(1).maybeSingle();
  if (had) redirect(`/projects/${had.id}#workspace`);
  const made = await startProject(s.title, s.said, true);
  if (!made.ok || !made.id) return { ok: false, message: made.message };
  // The workspace reads the plan oldest first. A note that doesn't save never loses the build.
  for (const line of s.plan) await addNote(made.id, "plan", line);
  await addNote(made.id, "next", s.next);
  redirect(`/projects/${made.id}#workspace`);
}
