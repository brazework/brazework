import { dbFeatures } from "@/lib/db-features";
import { isGoalKind } from "@/lib/goals";
import { loadGoal } from "@/lib/goal-load";
import { getViewer } from "@/lib/supabase/server";
import { sameWant, topicsOf, type SavedGoal, type Topics, type Want } from "./goal";
import { rememberedGoal } from "./keep";
import { cardState, type Report, type Result } from "./rules";

/** member: signed in, so it saves to their account. now: the goal they have. later: a different one they told
 *  Torch before logging in, which they can switch to. */
export type GoalView = { member: boolean; now: SavedGoal | null; later: Want | null; topics: Topics };
type Row = { state: string; result: Result | null; report: unknown; candidate_id?: string | null; token_hash?: string | null };

/** The goal question for a finished interview, or null when Torch shouldn't ask: no card, or someone else's. */
export async function goalAfter(row: Row): Promise<GoalView | null> {
  if (row.state !== "reported" || cardState(row.result) !== "ready" || !(await dbFeatures()).goals) return null;
  const { supabase, user, profile } = await getViewer();
  const member = !!(user && profile);
  if (row.candidate_id && row.candidate_id !== user?.id) return null;
  const [carried, saved] = await Promise.all([rememberedGoal(), member ? loadGoal(supabase, user.id) : null]);
  const told = carried && carried.hash === row.token_hash ? { kind: carried.kind, target: carried.target } : null;
  const topics = topicsOf((row.report ?? {}) as Partial<Report>, row.result);
  if (!member) return { member, now: told && { ...told, visible: false }, later: null, topics };
  const now = saved?.status === "active" ? { kind: saved.kind, target: saved.target, visible: saved.visible } : null;
  const newer = !!told && (!saved || carried!.at > Date.parse(saved.created_at));
  return { member, now, later: newer && !sameWant(told, now) ? told : null, topics };
}

/** What the browser sent, checked: said plainly when it doesn't fit, never quietly changed. */
export function cleanGoal(kind: unknown, target: unknown): ({ ok: true } & Want) | { ok: false; message: string } {
  if (!isGoalKind(kind)) return { ok: false, message: "Pick one first." };
  const t = typeof target === "string" ? target.replace(/\s+/g, " ").trim() : "";
  if (t.length > 80) return { ok: false, message: "Keep what it's in under 80 characters." };
  if (/[<>]/.test(t)) return { ok: false, message: "Leave out < and >." };
  return { ok: true, kind, target: t };
}
