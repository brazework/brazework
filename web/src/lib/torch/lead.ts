import type { FirstSessionStep } from "@/lib/first-session";
import { deskOrder, stepOf, type DeskRow } from "./desk";
import type { Field } from "./rules";

// What Torch puts in front of you when you open Brazework (2026-12-30): one thing to do, and where it sits on
// the way from "I built something" to "they want to talk". Home (app/(app)/feed) and the company's desk
// (app/(company)/employers/roles) both open on it. Pure, so the order is tested (tests/torch-lead.test.ts):
// a person waiting on you comes first, then what you left half done, then the next part of the way.
// It says where a piece of work stands. It never says how good it, or anyone, is.


export type Move =
  | { step: "talk"; title: string; body: string; href: string; go: string }
  | { step: "resume"; id: string; title: string }
  | { step: "show" }
  | { step: "opening"; org: string; role: string; roleId: string; result: string; need: string; more: number }
  | { step: "explain"; project: { id: string; title: string }; field: Field | "" }
  | { step: "sign"; session: Exclude<FirstSessionStep, { step: "build" }> }
  | { step: "aim" }
  | { step: "plan"; goal: string }
  | { step: "week"; title: string; how: string }
  | { step: "question"; question: string; missing: string }
  | { step: "more"; waiting: number };

export type LeadFacts = {
  /** Someone who wants to talk, already worded. */
  talk: { title: string; body: string; href: string; go: string } | null;
  /** Torch's interviews are on in this database. */
  interviews: boolean;
  /** Torch can research a goal right now. */
  torch: boolean;
  goals: boolean;
  mine: { id: string; title: string; done: boolean }[];
  /** Newest first. */
  projects: { id: string; title: string }[];
  /** The project they said "later" about, for each part. */
  later: { explain?: string; sign?: string };
  /** The first-session card's step for the newest work that nobody has been asked about, if any. */
  session: FirstSessionStep | null;
  field: string | null;
  signed: number; waiting: number; sent: number;
  goal: string;
  opening: Extract<Move, { step: "opening" }> | null;
  plan: { title: string; how: string } | null; planDone: boolean;
  question: { question: string; missing: string } | null;
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function nextMove(f: LeadFacts): Move {
  if (f.talk) return { step: "talk", ...f.talk };
  const half = f.mine.find((m) => !m.done);
  if (half) return { step: "resume", id: half.id, title: half.title };
  const newest = f.projects[0];
  if (!newest) return { step: "show" };
  if (f.opening) return f.opening;
  const explained = f.mine.some((m) => m.done && same(m.title, newest.title));
  // Someone whose work is already out being signed isn't pulled back to explain it, unless it's their first card.
  const settled = !f.session && f.mine.some((m) => m.done);
  if (f.interviews && !explained && !settled && f.later.explain !== newest.id) return { step: "explain", project: newest, field: fieldFor(newest.title, f.field) };
  if (f.session && f.session.step !== "build" && f.later.sign !== f.session.project.id) return { step: "sign", session: f.session };
  if (f.goals && !f.goal) return { step: "aim" };
  if (f.signed && f.goal && f.torch && !f.plan) return { step: "plan", goal: f.goal };
  if (f.plan && !f.planDone) return { step: "week", ...f.plan };
  if (f.question) return { step: "question", ...f.question };
  return { step: "more", waiting: f.waiting };
}

/** The interview's field for a piece of work: what its words say, else the member's own, else left for them to pick. */
const FIELD_OF: Record<string, Field> = {
  "Computer Science": "software", "Data & AI": "data", "Space Science": "aerospace", "Health & Medicine": "medicine", "Biology & Life Sciences": "biology",
  "Chemistry": "chemistry", "Physics": "physics", "Mathematics": "math", "Earth & Environment": "environment", "Engineering": "mechanical",
};
const WORDS: [RegExp, Field][] = [
  [/\b(mushrooms?|mycelium|mold|yeast|bacteria\w*|cells?|enzymes?|dna|pcr|plants?|seeds?|cultur(?:e|ed|ing)|incubat\w+)\b/i, "biology"],
  [/\b(drones?|quadcopters?|uavs?|propellers?)\b/i, "aerospace"],
  [/\b(rockets?|satellites?|cubesats?|flight computers?|avionics|telemetry)\b/i, "aerospace"],
  [/\b(rovers?|line.follow\w*)\b/i, "robotics"],
  [/\b(robots?|robotic|grippers?|pick.and.place|prosthe\w+|manipulators?)\b/i, "robotics"],
  [/\b(bridges?|truss|beams?|concrete|foundations?)\b/i, "civil"],
  [/\b(formula sae|fsae|baja|race ?cars?|go.?karts?|suspension|chassis)\b/i, "mechanical"],
  [/\b(pcbs?|circuits?|boards?|firmware|inverters?|battery|batteries|arduino|fpgas?|sensors?|solder\w*)\b/i, "electrical"],
  [/\b(machine learning|ml|neural|models?|classifiers?|datasets?|llms?|computer vision)\b/i, "data"],
  [/\b(servers?|backend|api|database|kubernetes|deploy\w*|pipelines?|websites?|web apps?|apps?|software|compilers?)\b/i, "software"],
  [/\b(gear\w*|brackets?|shafts?|pumps?|engines?|motors?|cad|tolerances?|weld\w*|machin\w+)\b/i, "mechanical"],
];
export function fieldFor(words: string, mine: string | null): Field | "" {
  return WORDS.find(([re]) => re.test(words))?.[1] ?? FIELD_OF[mine ?? ""] ?? "";
}

// ---------- The company's side ----------

export type DeskMove =
  | { step: "invite" }
  | { step: "mark" | "read"; id: string; who: string; role: string; about: string; brief: boolean; at: string | null }
  | { step: "wait"; n: number };

/** The company's one next thing: mark the call they've had, read the brief that's in, or send a link. */
export function deskMove(rows: DeskRow[], now: number): DeskMove {
  const top = deskOrder(rows, now)[0], s = top && stepOf(top, now).id;
  if (top && (s === "mark" || s === "read")) return { step: s, id: top.id, who: top.email, role: top.role_title, about: top.title, brief: top.has_brief, at: top.meets_at };
  const n = rows.filter((r) => ["sent", "opened", "started", "submitted"].includes(r.status)).length;
  return n ? { step: "wait", n } : { step: "invite" };
}
