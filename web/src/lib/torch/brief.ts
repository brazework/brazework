import type { Judged, Question, Report } from "./rules";

// What came out of a talk with Torch, one line for each thing it asked about. Talks a company asked for before 2027-01-01 also
// kept two suggested questions for its interviewer. Torch doesn't write those any more and no page shows them, but the old
// records still hold them, so their shape stays here. forCandidate() is all the person ever gets of those.
export type BriefQuestion = { ask: string; why: string; good: string; worry: string; deeper?: string; show?: string; kind: "problem" | "measure" | "choice" | "steps" | "change"; about: number | null };
/** clear: true explained, false not, null when nobody could judge it. */
export type BriefAnswer = { topic: string; clear: boolean | null; line: string };
export type Brief = { by: "torch" | "rules"; answers: BriefAnswer[]; questions: BriefQuestion[] };

/** One line per question Torch asked, in order. */
export function answersOf(plan: Question[], judged: Judged[]): BriefAnswer[] {
  return plan.map((q, i) => {
    const f = judged.find((j) => j.kept && !j.also && j.question === i + 1);
    return { topic: q.topic, clear: f ? f.kind === "finding" : null, line: f?.claim ?? "" };
  });
}

/** What the person sees about the parts that weren't clear. Someone a company invited gets the areas and never Torch's notes;
 *  on your own talk you see the notes. */
export function forCandidate(report: Partial<Report> & { reviewed?: unknown }, invited: boolean): { gaps: string[]; areas: string[] } {
  if (invited) return { gaps: [], areas: (report.brief?.answers ?? report.answers ?? []).map((a) => a.topic) };
  return { gaps: report.reviewed ? [] : (report.doubts ?? []).map((d) => d.claim), areas: [] };
}
