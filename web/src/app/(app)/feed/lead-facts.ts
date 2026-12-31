import { dbFeatures } from "@/lib/db-features";
import { claudeRoute } from "@/lib/claude";
import type { OpenQuestion } from "@/components/profile/open-questions";
import { wantsToTalk } from "@/lib/career";
import { myCareer } from "@/lib/career-load";
import { loadGoal } from "@/lib/goal-load";
import { myCompanies } from "@/lib/come-to-you";
import { goalTitle } from "@/lib/goals";
import { myOpportunities } from "@/lib/opportunities";
import { proofIds, shown } from "@/lib/role-match";
import { getViewer } from "@/lib/supabase/server";
import type { LeadFacts } from "@/lib/torch/lead";

// What Torch needs to know to pick the one next thing (lib/torch/lead.ts): your own work, cards, signatures, goal
// and openings, all read as you (row-level security), in one round.
export async function leadFacts(at: Pick<LeadFacts, "projects" | "session" | "field" | "later">): Promise<LeadFacts> {
  const { supabase, user } = await getViewer();
  const f = await dbFeatures();
  const interviews = f.torchInterviews && f.torchFlow;
  const uid = user!.id;
  const count = (status: string) => supabase.from("milestones").select("id", { count: "exact", head: true }).eq("owner_id", uid).eq("status", status);
  const [o, c, goal, mine, signed, waiting, asked, come] = await Promise.all([
    myOpportunities(), myCareer(), f.goals ? loadGoal(supabase, uid) : null,
    interviews ? supabase.rpc("my_interviews") : { data: [] },
    f.milestones ? count("verified") : { count: 0 }, f.milestones ? count("pending") : { count: 0 },
    supabase.rpc("my_open_questions"), myCompanies(),
  ]);
  const cards = (mine.data ?? []) as { id: string; title: string; state: string; result: string | null; shares: number }[];
  const intros = c?.intros ?? [], yes = wantsToTalk(intros);
  const talking = o?.list.find((x) => x.role.my_state === "talking");
  const match = come?.asks.find((a) => a.state === "asked");
  const talk = match
    ? { title: `${match.company} wants to talk`, body: `They read your signed work and it fits what they're working on: ${match.title}.`, href: "/opportunities#asked", go: "Decide" }
    : yes
    ? { title: `${yes.answer_name || yes.company} wants to talk`, body: `They opened the work you sent ${yes.company}${yes.answer_words ? ` and wrote: "${yes.answer_words.slice(0, 140)}"` : "."}`, href: "/opportunities#show", go: "Write back" }
    : talking ? { title: `${talking.role.org_name} wants to talk`, body: `They read the proof you sent for ${talking.role.title}.`, href: "/messages", go: "Open messages" } : null;
  // Once companies come to people, nobody is sent to a listed role.
  const best = f.matches ? undefined : o?.list.find((x) => !x.role.my_state && shown(x.match) > 0);
  const fact = best && o!.facts.find((x) => x.id === proofIds(best.match)[0]);
  const need = best?.match.needs.find((x) => x.results.length)?.need;
  const q = ((asked.data ?? []) as OpenQuestion[])[0];
  return {
    ...at, talk, interviews, torch: claudeRoute() !== "off" && f.career, goals: f.goals,
    mine: cards.map((x) => ({ id: x.id, title: x.title, done: x.state === "reported" })),
    signed: signed.count ?? 0, waiting: waiting.count ?? 0,
    // Sent to a real person: a card's link, a note Torch wrote, or an answer to an opening.
    sent: cards.reduce((n, x) => n + x.shares, 0) + intros.filter((i) => i.state !== "draft").length + (o?.list.filter((x) => x.role.my_state).length ?? 0),
    goal: goal && goal.status === "active" ? goalTitle(goal) : "",
    opening: best && fact && need ? { step: "opening", org: best.role.org_name, role: best.role.title, roleId: best.role.id, result: fact.title, need, more: shown(best.match) - 1 } : null,
    plan: c?.plan?.move ? { title: c.plan.move.title, how: c.plan.move.how } : null, planDone: !!c?.done,
    question: q ? { question: q.question, missing: q.missing ?? "" } : null,
  };
}
