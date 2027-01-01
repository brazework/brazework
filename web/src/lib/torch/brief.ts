import { BANNED, type Evidence, type Finding, type Judged, type Question, type Report, type Turn } from "./rules";

// The interviewer's brief: what the candidate explained to Torch, what they didn't, and two questions to
// ask in the real interview. Claude writes the questions (prompts.ts REPORTER); checkBrief() holds them to
// shape and to what Torch may say about people. If Claude is off or its reply doesn't check out, the rules
// write plain ones and the page says so. The two questions are the company's: forCandidate() is all the
// person who was interviewed ever gets.

/** What a question is after. Kept with every mark, so a company learns which kinds tell it something. */
export const KINDS = {
  problem: "What went wrong",
  measure: "How they know",
  choice: "Why this way",
  steps: "How it was done",
  change: "What if it changed",
} as const;
export type Kind = keyof typeof KINDS;
export const KIND_IDS = Object.keys(KINDS) as Kind[];

/** A typed answer can be prepared, by the person or by an AI. So each question comes with a second move:
 *  `deeper` changes one thing about the work once they've answered, and `show` asks to see something.
 *  Briefs written before 2026-12-27 have neither. */
export type BriefQuestion = { ask: string; why: string; good: string; worry: string; deeper?: string; show?: string; kind: Kind; about: number | null };
/** clear: true explained, false not, null when nobody could judge it. */
export type BriefAnswer = { topic: string; clear: boolean | null; line: string };
export type Brief = { by: "torch" | "rules"; answers: BriefAnswer[]; questions: BriefQuestion[] };

export const MARKS = [
  { id: "held_up", label: "Held up" }, { id: "partly", label: "Partly" }, { id: "did_not", label: "Didn't" }, { id: "not_asked", label: "Didn't ask" },
] as const;
export type Mark = (typeof MARKS)[number]["id"];
export type Marked = { question: number; mark: Mark; note: string };

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

/** One line per question Torch asked, in order: the seam at the top of the brief. */
export function answersOf(plan: Question[], judged: Judged[]): BriefAnswer[] {
  return plan.map((q, i) => {
    const f = judged.find((j) => j.kept && !j.also && j.question === i + 1);
    return { topic: q.topic, clear: f ? f.kind === "finding" : null, line: f?.claim ?? "" };
  });
}

/** Claude's two questions, or null when they break a rule: a word Torch doesn't use about people, a
 *  question Torch already asked the candidate, or the same question twice. */
export function checkBrief(qs: BriefQuestion[], turns: Turn[]): BriefQuestion[] | null {
  if (qs.length !== 2) return null;
  const asked = new Set(turns.filter((t) => t.speaker === "torch").map((t) => plain(t.body)));
  if (plain(qs[0].ask) === plain(qs[1].ask)) return null;
  for (const q of qs) {
    if ([q.ask, q.why, q.good, q.worry, q.deeper ?? "", q.show ?? ""].some((s) => BANNED.test(s))) return null;
    if (asked.has(plain(q.ask)) || (q.deeper && plain(q.deeper) === plain(q.ask))) return null;
  }
  return qs;
}

const RULE_KINDS: Kind[] = ["choice", "measure", "problem"]; // the order planQuestions() and PLANNER ask in

/** Two plain questions by rule: what wasn't clear first, then deeper on what was. */
export function rulesBrief(answers: BriefAnswer[]): Brief {
  const order = answers.map((a, i) => ({ a, i })).sort((x, y) => Number(x.a.clear === true) - Number(y.a.clear === true)).slice(0, 2);
  const questions = order.map(({ a, i }): BriefQuestion => a.clear === true
    ? { about: i + 1, kind: "change", ask: `If you did it again with half the time, what would you change about ${a.topic}?`,
        why: `They explained ${a.topic} to Torch. This checks how deep it goes.`,
        good: "They name something specific they'd drop or keep, and what it would cost.", worry: "They'd do it all the same way, or only talk about working faster.",
        deeper: "Now you have the time back, but half the budget. Does your answer change?", show: "Could you sketch it, and point at the part you'd change first?" }
    : { about: i + 1, kind: RULE_KINDS[i] ?? "steps", ask: `Walk me through ${a.topic}, step by step. What surprised you?`,
        why: a.clear === false ? `Torch asked about ${a.topic} and the answer left it unclear.` : `Torch asked about ${a.topic}, but nobody has judged the answer yet.`,
        good: "They tell it in order, with details you can picture: what they saw, tried and changed.", worry: "It stays general, or could describe anybody's project.",
        deeper: "Say that first step had gone the other way. What would you have done next?", show: "Could you sketch how it fit together? Leave out anything private." });
  return { by: "rules", answers, questions };
}

/** For an interview the candidate hasn't finished: questions about their work that fit any role. */
export function generalQuestions(skills: string[]): BriefQuestion[] {
  const s = skills[0]?.trim();
  return [
    { about: null, kind: "problem", ask: `Tell me about a time something you built${s ? ` using ${s}` : ""} didn't work. How did you find out why?`, why: "Finding a fault is hard to describe unless you did it.",
      good: "What they saw first, what they ruled out, and the moment it made sense.", worry: "Straight to the fix, with nothing about how they found it.",
      deeper: "Say that fix hadn't worked. What was next on your list?", show: "Could you sketch where it went wrong? Leave out anything private." },
    { about: null, kind: "measure", ask: "Pick one number you're proud of from that work. How did you measure it?", why: "People who did the work know where its numbers came from.",
      good: "The tool, the conditions, and what could have thrown it off.", worry: "The number with no idea how it was taken.",
      deeper: "Say you measured it again today and it came out 20% worse. Where would you look first?", show: "Is there a graph, a photo or a reading you can share? If it's private, sketch it." },
  ];
}

/** What the person who was interviewed sees about the parts that weren't clear. An invited candidate gets
 *  the areas and never Torch's notes or the two questions; on your own interview you see the notes. */
export function forCandidate(report: Partial<Report> & { reviewed?: unknown }, invited: boolean): { gaps: string[]; areas: string[] } {
  if (invited) return { gaps: [], areas: (report.brief?.answers ?? []).map((a) => a.topic) };
  return { gaps: report.reviewed ? [] : (report.doubts ?? []).map((d) => d.claim), areas: [] };
}

export type BriefInput = { evidence: Evidence[]; turns: Turn[]; answers: BriefAnswer[]; field: string; skills: string[]; described: boolean };
export type { Finding };

/** The two questions as plain text, for the calendar invite of whoever is running the interview. */
export function briefText(title: string, role: string, questions: BriefQuestion[]): string {
  return [`${title}${role ? ` (${role})` : ""}`, "Private to your team. Please don't send this to the candidate.", ...questions.map((q, i) => [
    `${i + 1}. ${q.ask}`, `Good answer: ${q.good}`, `Worry if: ${q.worry}`, ...(q.deeper ? [`Then change one thing: ${q.deeper}`] : []), ...(q.show ? [`Ask to see it: ${q.show}`] : []),
  ].join("\n"))].join("\n\n");
}
