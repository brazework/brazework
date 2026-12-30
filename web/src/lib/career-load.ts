import type Anthropic from "@anthropic-ai/sdk";
import { cache } from "react";
import { PLAN_FORMAT, PLAN_SYSTEM, SEARCH_SYSTEM, livePlan, parsePlan, planAge, planBasis, planPrompt, searchPrompt, type CareerPlan, type Freshness, type Intro, type Source } from "@/lib/career";
import { claudeClient, claudeModel, claudeRoute } from "@/lib/claude";
import { COPILOT_MODEL, copilotEnabled } from "@/lib/copilot";
import { WEB_SEARCH } from "@/lib/copilot-tools";
import { dbFeatures } from "@/lib/db-features";
import { loadGoal } from "@/lib/goal-load";
import type { Goal } from "@/lib/goals";
import type { BrainFact } from "@/lib/record-brain";
import { loadRecordFacts } from "@/lib/record-facts";
import { getViewer, type createClient } from "@/lib/supabase/server";
import { askTorchJson } from "@/lib/torch-json";

type DB = Awaited<ReturnType<typeof createClient>>;
export type Career = { goal: Goal | null; facts: BrainFact[]; plan: CareerPlan | null; age: Freshness; madeAt: string | null; done: boolean; intros: Intro[] };

/** The member's goal, plan and introductions. Null while supabase/career.sql hasn't run. */
export async function readCareer(db: DB, uid: string): Promise<Career | null> {
  const f = await dbFeatures();
  if (!f.career || !f.goals) return null;
  const [goal, facts, { data: row }, { data: intros }] = await Promise.all([
    loadGoal(db, uid), loadRecordFacts(db, uid),
    db.from("career_plans").select("basis, plan, made_at, move_done_at").eq("uid", uid).maybeSingle(),
    db.from("career_intros").select("*").eq("uid", uid).order("created_at", { ascending: false }).limit(40),
  ]);
  const active = goal?.status === "active" ? goal : null;
  const r = row as { basis: string; plan: unknown; made_at: string | null; move_done_at: string | null } | null;
  // A plan for a goal they've since changed is somebody else's plan: only one with this goal shows.
  const mine = !!r?.made_at && !!active && r.basis.startsWith(`v1|${active.kind}|${active.target.trim()}|`);
  const plan = mine ? livePlan(r!.plan, facts) : null;
  return { goal: active, facts, plan, madeAt: plan ? r!.made_at : null, done: !!r?.move_done_at, age: plan ? planAge(r!.basis, planBasis(active!, facts), r!.made_at!) : "changed", intros: (intros ?? []) as Intro[] };
}
export const myCareer = cache(async () => {
  const { supabase, user } = await getViewer();
  return user ? readCareer(supabase, user.id) : null;
});

/** What teams there ask for: Torch's notes from the web, and every page the search returned. */
async function research(goal: Goal, field: string): Promise<{ notes: string; pages: Source[] } | null> {
  const route = claudeRoute();
  if (route === "off") return null;
  try {
    const client = await claudeClient(route);
    const messages: Anthropic.MessageParam[] = [{ role: "user", content: searchPrompt(goal, field, new Date().toISOString().slice(0, 10)) }];
    const pages = new Map<string, Source>();
    let notes = "";
    for (let turn = 0; turn < 3; turn++) {
      const res = await client.messages.create({ model: claudeModel(COPILOT_MODEL, route), max_tokens: 6000, output_config: { effort: "low" }, system: SEARCH_SYSTEM, tools: [WEB_SEARCH], messages }, { timeout: 90_000, maxRetries: 1 });
      for (const b of res.content) {
        if (b.type === "web_search_tool_result" && Array.isArray(b.content)) for (const x of b.content) if (x.url.startsWith("https://")) pages.set(x.url, { url: x.url.slice(0, 500), title: x.title.replace(/\s+/g, " ").trim().slice(0, 120) });
        if (b.type === "text") notes += b.text;
      }
      if (res.stop_reason === "pause_turn") { messages.push({ role: "assistant", content: res.content as Anthropic.ContentBlockParam[] }); continue; }
      if (res.stop_reason !== "end_turn") return null;
      break;
    }
    return notes.trim() && pages.size ? { notes, pages: [...pages.values()] } : null;
  } catch (e) {
    console.error("[career] research failed", e instanceof Error ? e.name : "error");
    return null;
  }
}

export type PlanStage = "search" | "write";
/** Works out this week's plan and keeps it. `on` hears each step as it starts. */
export async function planNow(db: DB, uid: string, field: string, on: (s: PlanStage) => void): Promise<{ ok: boolean; message: string }> {
  const c = await readCareer(db, uid);
  if (!c) return { ok: false, message: "Plans aren't switched on yet." };
  if (!c.goal) return { ok: false, message: "Pick where you're headed first." };
  if (!(await copilotEnabled())) return { ok: false, message: "Torch is off right now. Try again later." };
  const { data: may, error } = await db.rpc("take_career_plan");
  if (error) return { ok: false, message: "Couldn't start. Try again." };
  if (!may) return { ok: false, message: "That's today's limit on new plans. Try again tomorrow." };
  on("search");
  const found = await research(c.goal, field);
  if (!found) return { ok: false, message: "Torch couldn't read enough about teams there. Try a more specific goal, or try again." };
  on("write");
  const raw = await askTorchJson({ system: PLAN_SYSTEM, user: planPrompt(c.goal, c.facts, found.notes, found.pages), format: PLAN_FORMAT, max: 8000, timeout: 60_000 });
  const made = raw ? parsePlan(raw, c.facts, found.notes, found.pages) : null;
  if (!made) return { ok: false, message: "Torch read the pages but couldn't finish the plan. Try again." };
  const saved = await db.rpc("save_career_plan", { p_basis: planBasis(c.goal, c.facts), p_plan: made.plan, p_intros: made.intros });
  return saved.error ? { ok: false, message: "The plan was made but didn't save. Try again." } : { ok: true, message: "" };
}
