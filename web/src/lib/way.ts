import { goalFrom, type GoalKind } from "@/lib/goals";

// The goal someone picks before they have an account (components/auth/goal-start.tsx). Kept in this browser's
// cookie through the confirmation email, then saved on About you (app/onboarding/actions.ts) and cleared. It never
// goes in an address. On another device it isn't there, so About you asks instead.
export const GOAL_COOKIE = "bw_goal";
export type PickedGoal = { kind: GoalKind; target: string };

export const goalCookie = (g: PickedGoal) => encodeURIComponent(`${g.kind}|${g.target}`);

/** The goal in the cookie's value, or null when there's none or it isn't one of ours. */
export function goalFromCookie(value: string | null | undefined): PickedGoal | null {
  if (!value) return null;
  let v = value;
  try { v = decodeURIComponent(value); } catch { return null; }
  const at = v.indexOf("|");
  return at < 0 ? goalFrom(v, "") : goalFrom(v.slice(0, at), v.slice(at + 1));
}
export function rememberGoal(g: PickedGoal | null) {
  document.cookie = `${GOAL_COOKIE}=${g ? goalCookie(g) : ""}; path=/; max-age=${g ? 60 * 60 * 24 * 7 : 0}; samesite=lax`;
}
/** The cookie's raw value: a string, so React can tell when it changed. */
export const readGoalCookie = () => document.cookie.match(new RegExp(`(?:^|; )${GOAL_COOKIE}=([^;]*)`))?.[1] ?? "";

// What the dark panel beside the forms shows (components/auth/way-panel.tsx). Each step says how awake the brain is
// and, once there's a goal or a build, puts it there. One small store, because the panel and the form are apart.
export type Way = { wake: number; goal?: PickedGoal | null; say?: "goal" | "hiring"; build?: { text: string; hasProof: boolean } };
let now: Way | null = null;
const heard = new Set<() => void>();
export const way = {
  get: () => now,
  set: (w: Way | null) => { now = w; heard.forEach((f) => f()); },
  on: (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; },
};
