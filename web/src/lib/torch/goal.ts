import { goalFrom, type GoalKind } from "@/lib/goals";
import type { BriefAnswer } from "./brief";
import type { Report, Result } from "./rules";

// "What do you want this to get you?": Torch asks once the card is made. The answer is the member's goal
// (lib/goals.ts, supabase/goals.sql), not a new kind of thing. It's optional, private unless they say
// otherwise, and never written on the interview, so a company's brief can't hold it. From the goal and from
// what was and wasn't clear, one next step, set here by code. It names nobody and promises no opening.

export type Want = { kind: GoalKind; target: string };
export type SavedGoal = Want & { visible: boolean };

/** The goals there already are, in words that fit a student, someone who works, and someone with no account. */
export const WANTS: { kind: GoalKind; label: string; words: string; example: string }[] = [
  { kind: "job", label: "A job", words: "a job", example: "mechanical design, or contract work" },
  { kind: "internship", label: "An internship", words: "an internship", example: "robotics" },
  { kind: "competition", label: "A challenge or competition", words: "a challenge or competition", example: "robotics" },
  { kind: "funding", label: "A sponsor or funding", words: "a sponsor or funding", example: "medical devices" },
  { kind: "research", label: "A place in a lab", words: "a place in a lab", example: "battery materials" },
  { kind: "grad", label: "Grad school", words: "grad school", example: "robotics" },
];
export const wantWords = (g: Want) => `${WANTS.find((w) => w.kind === g.kind)!.words}${g.target ? ` in ${g.target}` : ""}`;
export const sameWant = (a: Want | null, b: Want | null) => !!a && !!b && a.kind === b.kind && a.target === b.target;

export type Topics = { clear: string[]; unclear: string[] };
/** Topics are written about the person for the company; this says them to the person. */
const toYou = (s: string) => s.replace(/\bthey'd\b/gi, "you'd").replace(/\bthey\b/gi, "you").replace(/\btheir\b/gi, "your").replace(/\bthem\b/gi, "you");

/** Which of the three things were clear, by name only: never Torch's notes or the company's two questions. */
export function topicsOf(report: Partial<Report>, result: Result | null): Topics {
  const all: BriefAnswer[] = report.brief?.answers ?? report.answers ?? [];
  const pick = (clear: boolean) => all.filter((a) => a.clear === clear).map((a) => toYou(a.topic));
  // A person at Brazework can look again and call it all clear; their word replaces Torch's.
  return result === "holds_up" ? { clear: all.map((a) => toYou(a.topic)), unclear: [] } : { clear: pick(true), unclear: pick(false) };
}

const ASKS: Record<GoalKind, string> = {
  job: "An interviewer", internship: "An interviewer", competition: "A judge or a teammate", funding: "A sponsor", research: "The lab", grad: "A professor",
};
const SEND: Record<GoalKind, string> = {
  job: "Send this card to one company you'd like to work for.",
  internship: "Send this card to one company you'd like to intern with.",
  competition: "Send this card to one team or organizer you'd like to join.",
  funding: "Send this card to one sponsor, and say what the money would pay for.",
  research: "Send this card to one lab whose work is close to yours.",
  grad: "Send this card to one professor whose work is close to yours.",
};
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0]);

export type NextStep = { do: "again" | "send"; title: string; why: string };
/** One next step: get what was unclear clear first, and with nothing unclear, send the card to one place. */
export function nextFor(g: Want, t: Topics, result: Result | null): NextStep {
  if (t.unclear.length || result === "partly_confirmed") {
    const gap = t.unclear[0] ?? "the part that was still unclear";
    return {
      do: "again", title: `Be ready to explain ${gap}.`,
      why: `${t.clear.length ? `You explained ${list(t.clear)} clearly. ` : ""}${t.unclear[0] ? "This part was still unclear, and " : ""}${t.unclear[0] ? ASKS[g.kind].replace(/^./, (c) => c.toLowerCase()) : ASKS[g.kind]} could ask about it. Write down what you saw, what you tried and how you knew.`,
    };
  }
  return { do: "send", title: SEND[g.kind], why: `You explained all of it clearly.${t.clear[0] ? ` Start your message with ${t.clear[0]}.` : ""}` };
}

// Without an account there's nowhere to save a goal, so it waits in a cookie on their own browser, tied to
// this card by the link's sha256, until the card goes into an account (lib/torch/keep.ts).
export type Carried = Want & { hash: string; at: number };
export const packGoal = (c: Carried) => [c.hash, c.at, c.kind, encodeURIComponent(c.target)].join(".");
export function unpackGoal(raw: string | undefined): Carried | null {
  const m = /^([0-9a-f]{64})\.(\d{13})\.([a-z]+)\.(.*)$/.exec(raw ?? "");
  if (!m) return null;
  let target = "";
  try { target = decodeURIComponent(m[4]); } catch { return null; }
  const g = goalFrom(m[3], target);
  return g ? { ...g, hash: m[1], at: Number(m[2]) } : null;
}
