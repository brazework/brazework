import { guessField } from "@/lib/front-door";

// A new member's first session (Linear BRA-34): it should end with a project, its first milestone with
// proof, and an ask for someone who saw it to sign. On 29 Nov production had 6 members: 5 in a club,
// 1 with a project, none with signed work (docs/verified-work-data.md, item 0.9). Home's log box holds
// one card that walks those three steps (app/(app)/feed/first-session.tsx) until an ask has gone out;
// /admin counts how far members get (supabase/first-session-funnel.sql). Pure, and tested
// (tests/first-session.test.ts).

export type FirstSessionProject = { id: string; title: string };
export type FirstSessionMilestone = { id: string; title: string; status: string; project_id: string; evidence: string; items: number };

/** Where the member is: start a build, log its first milestone, or ask about the draft they saved. */
export type FirstSessionStep =
  | { step: "build" }
  | { step: "milestone"; project: FirstSessionProject }
  | { step: "ask"; project: FirstSessionProject; milestone: { id: string; title: string; hasProof: boolean } };

/**
 * The card's step, or null once it has nothing to ask: any milestone that isn't a draft means an ask
 * went out (to a club or a person) or GitHub backed it. Projects and milestones come newest first.
 * `dismissed`: they tapped "Skip for now" on a later step; starting a build has its own way out.
 */
export function firstSessionStep(f: { projects: FirstSessionProject[]; milestones: FirstSessionMilestone[]; dismissed: boolean }): FirstSessionStep | null {
  if (!f.projects.length) return { step: "build" };
  if (f.milestones.some((m) => m.status !== "draft")) return null;
  if (f.dismissed) return null;
  const draft = f.milestones.find((m) => m.status === "draft");
  if (draft) {
    const project = f.projects.find((p) => p.id === draft.project_id) ?? { id: draft.project_id, title: "" };
    return { step: "ask", project, milestone: { id: draft.id, title: draft.title, hasProof: draft.evidence.trim() !== "" || draft.items > 0 } };
  }
  return { step: "milestone", project: f.projects[0] };
}

// A first milestone is usually small. Three to tap and edit, for the field the build sounds like
// (lib/front-door.ts guessField), so the box is never blank. Nothing here is saved until they say so.
const STARTERS: Record<string, string[]> = {
  "Engineering": ["First prototype built", "CAD model finished", "Passed its first test"],
  "Computer Science": ["First version runs", "Shipped the first feature", "First people tried it"],
  "Data & AI": ["Collected and cleaned the dataset", "Trained the first model", "Beat the baseline"],
  "Space Science": ["Finished the design review", "First test fire", "Flight hardware assembled"],
  "Health & Medicine": ["Protocol written", "First prototype tested", "Presented to the clinic"],
  "Biology & Life Sciences": ["First experiment run", "Reproduced the result", "Presented at lab meeting"],
  "Chemistry": ["First synthesis worked", "Characterized the product", "Presented at group meeting"],
  "Physics": ["Built the setup", "First measurement", "Matched the model"],
  "Mathematics": ["Proved the first lemma", "Wrote up the argument", "Presented it at the seminar"],
  "Earth & Environment": ["Collected the first samples", "Ran the first analysis", "Presented the findings"],
  "Business & Entrepreneurship": ["Talked to the first 10 customers", "Built the pitch deck", "First sale"],
  "Design & Arts": ["First draft finished", "Shared it for critique", "Final piece shown"],
  "Media & Communication": ["First episode published", "First story out", "Reached the first 100 people"],
  "Social Sciences & Policy": ["Survey designed", "First interviews done", "Presented the findings"],
  "Education": ["Taught the first session", "Wrote the lesson plan", "First students finished it"],
};
const STUDENT = ["Sketched the plan", "First version working", "Showed it to my class"];
const WORK = ["Wrote the plan", "Shipped the first version", "Demoed it to the team"];

/** Three starter milestone titles for a project: by the field its title sounds like, else the member's own. */
export function starterMilestones(projectTitle: string, field: string | null | undefined, student: boolean): string[] {
  const guessed = guessField(projectTitle) ?? field ?? "";
  return STARTERS[guessed] ?? (student ? STUDENT : WORK);
}

// ---------- /admin: how far new members get ----------

/** One sign-up cohort, from admin_first_session() (supabase/first-session-funnel.sql). `*_1d`: within a day of signing up. */
export type FunnelCohort = {
  signed_up: number; project: number; milestone: number; asked: number; signed: number;
  project_1d: number; milestone_1d: number; asked_1d: number;
};
export type FirstSessionFunnel = { recent_days: number; recent: FunnelCohort; all: FunnelCohort };
export type FunnelRow = { label: string; n: number; share: string; dayOne: number | null; kept: string };

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "–");

/** Signed up → project → milestone → ask sent → signed: each step's count, its share of sign-ups, how
 *  many got there on day one, and how many of the step before made it ("kept"). */
export function funnelRows(c: FunnelCohort): FunnelRow[] {
  const steps: [string, number, number | null][] = [
    ["Signed up", c.signed_up, null],
    ["Started a project", c.project, c.project_1d],
    ["Logged a milestone", c.milestone, c.milestone_1d],
    ["Asked someone to sign", c.asked, c.asked_1d],
    ["Got it signed", c.signed, null],
  ];
  return steps.map(([label, n, dayOne], i) => ({ label, n, share: pct(n, c.signed_up), dayOne, kept: i === 0 ? "" : pct(n, steps[i - 1][1]) }));
}

/** The step that loses the most people (the lowest "kept"), to name on the page; null when nobody signed up. */
export function biggestLeak(rows: FunnelRow[]): FunnelRow | null {
  let worst: FunnelRow | null = null, low = Infinity;
  for (let i = 1; i < rows.length; i++) {
    const before = rows[i - 1].n;
    if (!before) continue;
    const kept = rows[i].n / before;
    if (kept < low) { low = kept; worst = rows[i]; }
  }
  return worst;
}
