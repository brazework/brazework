import { findLeaks, type Leak } from "@/lib/leak-check";
import type { Brief, BriefAnswer } from "./brief";

// Torch interviews, the pure part (Linear BRA-161). Six steps, each a plain function so it's tested
// (tests/torch-rules.test.ts, tests/torch-eval.test.ts):
//   Reader      what the person shared  → evidence, each with a label (E1, E2, …)
//   Planner     evidence + skills       → three questions about their own decisions
//   Interviewer an answer               → one follow-up when it's thin, else the next question
//   Evaluator   questions + answers     → findings and doubts, each citing evidence or turns
//   Enforcement findings                → only claims that cite real evidence or turns, in allowed words
//   Reporter    kept findings           → the result (set here, by code), the report and the receipt
// With a Claude route, lib/torch/engine.ts asks Claude for the Reader, Planner, Interviewer and Evaluator
// and checks every answer against these same shapes; Enforcement and the result are always code.
// Torch never scores, ranks, hires or rejects anyone: it says what the work and the answers show.

export const PROMPT_VERSION = "torch-2026-12-30";
export const CONSENT_VERSION = "consent-v1";

export type Field = "biology" | "chemistry" | "physics" | "environment" | "medicine" | "lab_science" | "software" | "data" | "security"
  | "aerospace" | "chemical" | "civil" | "electrical" | "materials" | "mechanical" | "robotics" | "math" | "technician" | "other";
// All of STEM, grouped the way people look for themselves. The database holds the same list
// (supabase/torch-interviews-flow.sql; tests/torch-fields.test.ts keeps them equal).
export const FIELD_GROUPS: { name: string; fields: { id: Field; label: string }[] }[] = [
  { name: "Science", fields: [{ id: "biology", label: "Biology and biotech" }, { id: "chemistry", label: "Chemistry" }, { id: "physics", label: "Physics and astronomy" }, { id: "environment", label: "Earth and environment" }, { id: "medicine", label: "Medicine and health" }, { id: "lab_science", label: "Other lab science" }] },
  { name: "Technology", fields: [{ id: "software", label: "Software" }, { id: "data", label: "Data and AI" }, { id: "security", label: "IT and security" }] },
  { name: "Engineering", fields: [{ id: "aerospace", label: "Aerospace" }, { id: "chemical", label: "Chemical and process" }, { id: "civil", label: "Civil and structural" }, { id: "electrical", label: "Electrical and electronics" }, { id: "materials", label: "Materials and manufacturing" }, { id: "mechanical", label: "Mechanical" }, { id: "robotics", label: "Robotics" }] },
  { name: "Mathematics", fields: [{ id: "math", label: "Mathematics and statistics" }] },
  { name: "Skilled trades", fields: [{ id: "technician", label: "Technicians and trades" }] },
  { name: "Anything else", fields: [{ id: "other", label: "Something else" }] },
];
export const FIELDS = FIELD_GROUPS.flatMap((g) => g.fields);
export const fieldLabel = (f: string | null | undefined) => FIELDS.find((x) => x.id === f)?.label ?? "STEM";

export type ArtifactKind = "file" | "photo" | "link" | "description" | "milestone";
export type Artifact = { id: string; kind: ArtifactKind; body: string | null; link_url: string | null; storage_path: string | null; mime: string | null; name?: string };
export type EvidenceKind = "decision" | "number" | "problem" | "file" | "photo" | "link" | "milestone" | "statement";
export type Evidence = { label: string; artifact_id: string | null; kind: EvidenceKind; location: string; summary: string };
/** Where on the work something is: the side of a 3D model, or a box on a photo (left, top, right, bottom, each 0 to 1).
 *  The page turns or zooms the person's own work to it while Torch talks about it. */
export type Spot = { view?: "angled" | "front" | "side" | "top"; box?: [number, number, number, number] };
export type Question = { q: string; evidence: string[]; topic: string };
export type TurnKind = "intro" | "question" | "follow_up" | "answer" | "closing";
export type Turn = { seq: number; speaker: "torch" | "person"; kind: TurnKind; evidence_labels: string[]; body: string };
export type Finding = { kind: "finding" | "doubt"; claim: string; evidence: string[]; turns: number[]; question?: number; /** Explained along the way to a question they missed: on the card, never counted. */ also?: true }; // question: 1 to 3, set when Claude judged it
export type Judged = Finding & { kept: boolean; drop_reason: string | null };
// not_judged: Claude was off or failed when it was time to judge. The rules can hear how an answer sounds,
// not whether it is true, so they never decide; a person at Brazework does (settle(), the review queue).
export type Result = "holds_up" | "partly_confirmed" | "not_confirmed" | "not_judged";

export const RESULT_COPY: Record<Result, { label: string; line: string; tone: "ok" | "wait" | "muted" }> = {
  holds_up: { label: "Explained clearly", line: "They explained their own decisions, and the details match what they shared.", tone: "ok" },
  partly_confirmed: { label: "Partly explained", line: "They explained some of it well, and some of it is still unclear.", tone: "wait" },
  not_confirmed: { label: "Still unclear", line: "The answers left the work unclear. That's about one conversation, not a verdict on the person.", tone: "muted" },
  not_judged: { label: "Not judged yet", line: "The interview is saved, but Torch couldn't judge the answers. A person at Brazework will read it.", tone: "muted" },
};

const MAX_EVIDENCE = 8;
// Cut at a word, never inside one: half a number would misquote them.
const clip = (s: string, n: number) => { if (s.length <= n) return s; const cut = s.slice(0, n), at = cut.lastIndexOf(" "); return `${(at > n / 2 ? cut.slice(0, at) : cut.slice(0, n - 1)).trimEnd()}…`; };
// A result usually compares: the sentence with the most numbers is the one worth asking about, and
// on a tie the later one, since people describe the setup first.
const numbers = (e: Evidence) => (e.summary.match(/\d[\d,.]*/g) ?? []).length;
const squash = (s: string) => s.replace(/\s+/g, " ").trim();
const words = (s: string) => (s.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) ?? []);
const STOP = new Set("the a an and or but of to in on at for with by from as is are was were be been it its this that these those i we you they he she my our your their me us them so if then than there here not no yes do did done have has had can could would should will just very also about into over under more most some any all each which who what when where why how one two up out off".split(" "));
const content = (s: string) => words(s).filter((w) => w.length > 2 && !STOP.has(w));

// ---------- Reader ----------

const DECISION = /\b(chose|chosen|decided|decision|picked|selected|went with|instead of|rather than|trade-?off|switched|opted|because|so that)\b/i;
const NUMBER = /\b\d[\d,.]*\s?(%|mm|cm|m|km|in|ft|kg|g|lb|n|nm|kn|psi|mpa|gpa|v|mv|a|ma|w|kw|hz|khz|mhz|ghz|ms|s|sec|min|hours?|days?|weeks?|°c|°f|c|k|rpm|fps|gb|mb|tb|x|ppm|ml|l|ul|µl|users?|requests?|rows?)?\b/i;
const PROBLEM = /\b(failed|failure|broke|broken|bug|issue|problem|fix(ed)?|debug(ged)?|crack(ed)?|overheat(ed|ing)?|leak(ed|ing)?|noise|drift|vibration|wrong|mistake|redesign(ed)?|iterat(e|ed|ion))\b/i;

export function sentences(text: string): string[] {
  return text.replace(/\r/g, "").split(/(?<=[.!?])\s+|\n+/).map(squash).filter((s) => words(s).length >= 5);
}

/** The evidence in what they shared: the sentences worth asking about, then files, photos and links. */
export function readEvidence(artifacts: Artifact[]): Evidence[] {
  type Cand = Omit<Evidence, "label"> & { rank: number; order: number };
  const cands: Cand[] = [];
  let order = 0;
  for (const a of artifacts) {
    const name = a.name || a.storage_path?.split("/").pop()?.replace(/^[0-9a-f-]{8,}-/, "") || "";
    if (a.kind === "photo" || (a.kind === "file" && !a.body)) {
      cands.push({ artifact_id: a.id, kind: a.kind === "photo" ? "photo" : "file", location: name || a.kind, summary: `${a.kind === "photo" ? "Photo" : "File"}: ${clip(name || "untitled", 120)}`, rank: 2, order: order++ });
    }
    if (a.kind === "link" && a.link_url) cands.push({ artifact_id: a.id, kind: "link", location: a.link_url, summary: `Link: ${clip(a.link_url, 160)}`, rank: 3, order: order++ });
    const where = a.kind === "milestone" ? "Club milestone" : a.kind === "description" ? "Their description" : name || "Their file";
    sentences(a.body ?? "").forEach((s, i) => {
      const kind: EvidenceKind = a.kind === "milestone" && i === 0 ? "milestone" : DECISION.test(s) ? "decision" : PROBLEM.test(s) ? "problem" : NUMBER.test(s) ? "number" : "statement";
      const rank = kind === "milestone" ? 0 : kind === "decision" ? 1 : kind === "problem" ? 1 : kind === "number" ? 2 : 4;
      cands.push({ artifact_id: a.id, kind, location: `${where}, sentence ${i + 1}`, summary: clip(s, 300), rank, order: order++ });
    });
  }
  const picked = cands.slice().sort((x, y) => x.rank - y.rank || x.order - y.order).slice(0, MAX_EVIDENCE).sort((x, y) => x.order - y.order);
  return picked.map((c, i) => ({ label: `E${i + 1}`, artifact_id: c.artifact_id, kind: c.kind, location: c.location, summary: c.summary }));
}

// ---------- Planner ----------

const quote = (s: string) => `“${clip(s.replace(/^(Photo|File|Link): /, ""), 110).replace(/[.!?]+$/, "")}”`;

/** Three questions about their own decisions, each tied to the evidence it's about. */
export function planQuestions(evidence: Evidence[], skills: string[], title: string, forRole = true): Question[] {
  const by = (...kinds: EvidenceKind[]) => evidence.filter((e) => kinds.includes(e.kind));
  const used = new Set<string>();
  const take = (list: Evidence[]) => { const e = list.find((x) => !used.has(x.label)); if (e) used.add(e.label); return e; };
  const out: Question[] = [];
  // A decision first: asking "why did you do it that way?" about the problem they had makes no sense.
  const d = take([...by("decision"), ...by("milestone"), ...by("statement")]);
  out.push(d
    ? { q: `You wrote ${quote(d.summary)}. Why did you do it that way, and what else did you consider?`, evidence: [d.label], topic: "a design decision" }
    : { q: `What was the hardest decision you made building ${clip(title, 80)}, and what else did you consider?`, evidence: [], topic: "a design decision" });
  const p = take([...by("problem"), ...by("number").reverse().sort((a, b) => numbers(b) - numbers(a)), ...by("photo", "file")]);
  out.push(p
    ? p.kind === "number"
      ? { q: `Where does the number in ${quote(p.summary)} come from, and how did you check it?`, evidence: [p.label], topic: "a number they gave" }
      : p.kind === "problem"
        ? { q: `About ${quote(p.summary)}: how did you find out, and what did you change?`, evidence: [p.label], topic: "a problem they solved" }
        : { q: `Walk me through ${quote(p.summary)}: what does it show, and which part of it is yours?`, evidence: [p.label], topic: "what they shared" }
    : { q: "What went wrong along the way, how did you find out, and what did you change?", evidence: [], topic: "a problem they solved" });
  const skill = skills.map((s) => s.trim()).find(Boolean);
  const e3 = take(evidence);
  out.push(skill
    ? { q: `${forRole ? `The role needs ${clip(skill, 60)}` : `You listed ${clip(skill, 60)}`}. Show me where you used it here: what did you do yourself, step by step?`, evidence: e3 ? [e3.label] : [], topic: skill }
    : { q: "If you built it again tomorrow, what would you change, and why?", evidence: e3 ? [e3.label] : [], topic: "what they'd change" });
  return out;
}

export const introLine = (company: string | null) =>
  company
    ? `Hi, I'm Torch. ${company} asked to see how you work. I'll ask three questions about what you shared. Answer in your own words; there are no trick questions.`
    : "Hi, I'm Torch. I'll ask three questions about what you shared. Answer in your own words; there are no trick questions.";
export const CLOSING = "Thanks, that's everything. Send it when you're ready, and Torch will make your card.";

// ---------- Interviewer ----------

/** How specific an answer is, from what's in it (not a score on the person: it only picks the next turn). */
export function signals(answer: string, evidence: Evidence[] = []) {
  const w = words(answer);
  const evTerms = new Set(evidence.flatMap((e) => content(e.summary)));
  const overlap = new Set(content(answer).filter((t) => evTerms.has(t))).size;
  return {
    long: w.length >= 40,
    number: /\d/.test(answer),
    because: /\b(because|so that|since|which meant|that's why|the reason)\b/i.test(answer),
    mine: /\b(i|i'd|i'm|i've|my)\b/i.test(answer),
    alternative: /\b(instead|rather than|considered|tried|compared|alternative|option|versus|vs\.?)\b/i.test(answer),
    matches: overlap >= 2,
    steps: (answer.match(/\b(first|then|next|after that|afterwards|finally|before|once)\b/gi) ?? []).length >= 2,
    vague: w.length < 18 || /\b(i don'?t (know|remember)|not sure|it just works|someone else|my teammate did)\b/i.test(answer),
  };
}
const strength = (s: ReturnType<typeof signals>) => [s.long, s.number, s.because, s.mine, s.alternative, s.matches, s.steps].filter(Boolean).length;

/** One follow-up for a thin answer, at most once per question. Otherwise move on. */
export function nextTurn(plan: Question[], turns: Turn[], evidence: Evidence[]): { kind: "follow_up" | "question" | "closing"; body: string; evidence: string[] } {
  const asked = turns.filter((t) => t.speaker === "torch" && t.kind === "question").length;
  const last = turns[turns.length - 1];
  const prevTorch = [...turns].reverse().find((t) => t.speaker === "torch");
  if (last?.speaker === "person" && prevTorch?.kind === "question") {
    const q = plan[asked - 1];
    const s = signals(last.body, evidence.filter((e) => q?.evidence.includes(e.label)));
    if (s.vague || strength(s) <= 1) {
      return { kind: "follow_up", evidence: q?.evidence ?? [], body: "Can you be more specific? Name the part, the number or the moment you mean, and what you did yourself." };
    }
  }
  if (asked < plan.length) return { kind: "question", body: plan[asked].q, evidence: plan[asked].evidence };
  return { kind: "closing", body: CLOSING, evidence: [] };
}

// ---------- Evaluator ----------

function trigrams(s: string): Set<string> {
  const w = words(s);
  const out = new Set<string>();
  for (let i = 0; i + 2 < w.length; i++) out.add(`${w[i]} ${w[i + 1]} ${w[i + 2]}`);
  return out;
}
/** Share of the answer's three-word runs that also appear in what they shared: high means it's read back, not explained. */
export function copiedShare(answer: string, shared: string): number {
  const a = trigrams(answer);
  if (a.size < 6) return 0;
  const s = trigrams(shared);
  let n = 0;
  for (const t of a) if (s.has(t)) n++;
  return n / a.size;
}

/** Findings and doubts, one per question, each citing the evidence and the turns it rests on. */
export function evaluate(plan: Question[], turns: Turn[], evidence: Evidence[], sharedText: string): Finding[] {
  const out: Finding[] = [];
  let qi = -1;
  const groups: { q: Question; turns: Turn[] }[] = [];
  for (const t of turns) {
    if (t.speaker === "torch" && t.kind === "question") { qi++; if (plan[qi]) groups.push({ q: plan[qi], turns: [t] }); continue; }
    if (qi >= 0 && groups[groups.length - 1]) groups[groups.length - 1].turns.push(t);
  }
  for (const g of groups) {
    const answers = g.turns.filter((t) => t.speaker === "person");
    if (!answers.length) continue;
    const text = answers.map((a) => a.body).join(" ");
    const ev = evidence.filter((e) => g.q.evidence.includes(e.label));
    const s = signals(text, ev);
    const seqs = g.turns.map((t) => t.seq);
    const copied = copiedShare(text, sharedText) >= 0.6;
    const n = strength(s);
    if (copied) {
      out.push({ kind: "doubt", claim: `On ${g.q.topic}, the answer repeats what they shared nearly word for word instead of explaining it.`, evidence: g.q.evidence, turns: seqs });
    } else if (n >= 3 && !s.vague) {
      const how = [s.because && "said why", s.alternative && "named what else they considered", s.number && "gave specific numbers", s.steps && "walked through the steps", s.matches && "matched the details they shared"].filter(Boolean) as string[];
      out.push({ kind: "finding", claim: `Explained ${g.q.topic} in their own words${how.length ? `: ${how.slice(0, 3).join(", ")}` : ""}.`, evidence: g.q.evidence, turns: seqs });
    } else if (n <= 1 || s.vague) {
      out.push({ kind: "doubt", claim: `Couldn't explain ${g.q.topic} beyond a general answer.`, evidence: g.q.evidence, turns: seqs });
    } else {
      out.push({ kind: "doubt", claim: `Gave a partial answer on ${g.q.topic}; worth asking about it in a live interview.`, evidence: g.q.evidence, turns: seqs });
    }
  }
  return out;
}

// ---------- Enforcement (code only) ----------

/** Words Torch never uses about a person: no scores, ranks, verdicts or accusations. */
// Verdicts on a person, never the work's own words: a part fails, a test is passed, an option is rejected,
// steel has a grade, a pump has a rating and latency has a percentile.
export const BANNED = new RegExp([
  /\b(hire|hired|hiring|fraud(ulent)?|liar|lying|lied|cheat(ed|er|ing)?|dishonest|plagiari[sz](ed|m)|ai[- ]generated|chatgpt|fake)\b/,
  /\b(candidate|person|applicant|they|he|she) (should|must) be (rejected|passed|failed|ranked|graded|scored|rated)\b/,
  /\b(candidate|person|applicant) (is|was|gets?|got) (rejected|passed|failed|ranked|graded|scored|rated)\b/,
  /\b(reject|pass|fail|rank|grade|score|rate)(s|e?d|ing)? (the|this|that) (candidate|person|applicant|interview)\b/,
  /\b(scored?|graded?|rated?|rating) (them |of )?\d+ ?(\/|out of) ?\d+/,
  /\b(percentile|percent|%) of (candidates|applicants|people)\b/,
].map((r) => r.source).join("|"), "i");

/** The claim in words a reader understands: evidence codes (E1, E2) are for the links beside it, never the
 *  sentence. A code the person used themselves stays, because then it's a real name (an E3 ligase). */
export function withoutCodes(text: string, evidence: Evidence[], turns: Turn[]): string {
  const theirs = `${evidence.map((e) => e.summary).join(" ")} ${turns.map((t) => t.body).join(" ")}`;
  const codes = evidence.map((e) => e.label).filter((l) => !new RegExp(`\\b${l}\\b`).test(theirs));
  if (!codes.length) return text;
  const one = `(?:${codes.join("|")})\\b(?!\\.\\d)`, list = `${one}(?:(?:\\s*,\\s*and\\s+|\\s*,\\s*|\\s+and\\s+|\\s*&\\s*|\\s*[-–]\\s*)${one})*`;
  const cite = "(?:consistent with|in line with|agree(?:s|ing) with|fit(?:s|ting)?|match(?:es|ing)?|support(?:s|ing|ed by)|backed by|based on|citing|per|see|from)";
  return text
    .replace(new RegExp(`\\s*[([](?:${cite}\\s+|evidence\\s+)?${list}(?:[,;]?\\s*turns?\\s+\\d+(?:(?:\\s*,\\s*|\\s+and\\s+)\\d+)*)?[)\\]]`, "g"), "")
    .replace(new RegExp(`,\\s+(?:(?:which|and|all|both)\\s+)?(?:(?:is|are)\\s+)?${cite}\\s+(?:evidence\\s+)?${list}(?=\\s*(?:[.,;]|$))`, "g"), "")
    .replace(new RegExp(`(^|[.!?]\\s+)(?:[Ee]vidence\\s+)?${list}`, "g"), "$1What they shared")
    .replace(new RegExp(`(?:evidence\\s+)?\\b${list}`, "g"), "what they shared")
    .replace(/\s+([.,;])/g, "$1");
}

/** Keep only claims that cite real evidence or turns, in words Torch is allowed to use. */
export function enforce(findings: Finding[], evidence: Evidence[], turns: Turn[]): Judged[] {
  const labels = new Set(evidence.map((e) => e.label));
  const seqs = new Set(turns.map((t) => t.seq));
  return findings.map((f) => {
    const claim = withoutCodes(squash(f.claim ?? ""), evidence, turns);
    const ev = (f.evidence ?? []).filter((l) => labels.has(l));
    const ts = (f.turns ?? []).filter((n) => seqs.has(n));
    const why =
      !claim || claim.length > 500 ? "No claim, or too long." :
      BANNED.test(claim) ? "Uses a word Torch doesn't use about people." :
      (f.evidence ?? []).some((l) => !labels.has(l)) ? "Cites evidence that doesn't exist." :
      (f.turns ?? []).some((n) => !seqs.has(n)) ? "Cites a turn that doesn't exist." :
      !ev.length && !ts.length ? "Cites nothing." : null;
    return { ...f, claim, evidence: ev, turns: ts, kept: why === null, drop_reason: why };
  });
}

/** The result, from kept findings only. Set by code, never by the model. */
export function decide(judged: Judged[]): Result {
  const kept = judged.filter((j) => j.kept);
  const found = kept.filter((j) => j.kind === "finding" && !j.also).length;
  // A doubt counts even when its wording was dropped, and so does an answer whose finding was: dropping a
  // sentence must never lift a result.
  const open = judged.some((j) => j.kind === "doubt" || (j.question && !j.kept));
  if (found >= 2 && !open) return "holds_up";
  if (found >= 1) return "partly_confirmed";
  return "not_confirmed";
}

/** A person looks again when the result is mixed, or private info is still flagged. */
export function needsReview(judged: Judged[], leakFlagsOpen: boolean): "doubt" | "private_info" | null {
  if (leakFlagsOpen) return "private_info";
  const kept = judged.filter((j) => j.kept);
  return kept.some((j) => j.kind === "finding") && kept.some((j) => j.kind === "doubt") ? "doubt" : null;
}

// ---------- Reporter ----------

/** The findings and the result. With Claude's findings, the usual rules decide. Without them nothing is
 *  confirmed or doubted: a fluent made-up answer passes every pattern the rules know. */
export function settle(fromTorch: Finding[] | null, evidence: Evidence[], turns: Turn[]): { judged: Judged[]; result: Result } {
  if (!fromTorch) return { judged: [], result: "not_judged" };
  const judged = enforce(fromTorch, evidence, turns);
  return { judged, result: decide(judged) };
}
/** What to tell the person who judges it: the one thing the rules do catch, answers copied from the work. */
export function reviewNote(rules: Finding[]): string {
  const copied = rules.filter((f) => f.kind === "doubt" && f.claim.includes("word for word")).map((f) => f.claim);
  return ["Torch couldn't judge this one. Read the answers and decide.", ...copied].join(" ").slice(0, 2000);
}
export type Report = {
  version: string; reader: "torch" | "rules"; result: Result; summary: string; described_only: boolean;
  confirmed: { claim: string; evidence: string[]; turns: number[] }[];
  doubts: { claim: string; evidence: string[]; turns: number[] }[];
  ask_next: string[]; evidence_count: number; dropped: number;
  brief?: Brief; // an invited interview's two questions (brief.ts); reports before 2026-12-24 have ask_next only
  answers?: BriefAnswer[]; // your own interview: what was clear and what wasn't, by topic (an invited one has it in the brief)
};
/** Whether there's a card to keep and send. It lists only what was explained clearly (Josh, 27 Dec 2026): what
 *  stayed unclear, and any count or grade that hints at it, is in the company's brief and nowhere else. With
 *  nothing explained clearly there is no card. */
export type CardState = "ready" | "none" | "waiting";
export const cardState = (result: Result | null): CardState => (result === "not_judged" ? "waiting" : result === "not_confirmed" ? "none" : "ready");

export type Receipt = {
  version: string; headline: string; field: string; skills: string[];
  described_only: boolean; origin: "invited" | "self_started" | "club"; club: string | null;
  confirmed: string[]; evidence: { label: string; kind: EvidenceKind; summary: string }[]; date: string;
  at?: string; // when, to the second, so each reader sees their own day
};

export function buildReport(p: { result: Result; judged: Judged[]; evidence: Evidence[]; described: boolean; reader: "torch" | "rules"; plan: Question[] }): Report {
  const kept = p.judged.filter((j) => j.kept);
  const pick = (k: Finding["kind"]) => kept.filter((j) => j.kind === k).map((j) => ({ claim: j.claim, evidence: j.evidence, turns: j.turns }));
  const doubts = pick("doubt");
  const asked = p.judged.filter((j) => j.question && !j.also).length;
  const topics = kept.filter((j) => j.kind === "doubt").map((j) => (j.question ? p.plan[j.question - 1] : p.plan.find((q) => j.claim.includes(q.topic)))?.topic).filter(Boolean) as string[];
  return {
    version: PROMPT_VERSION, reader: p.reader, result: p.result, described_only: p.described,
    summary: `${RESULT_COPY[p.result].line}${p.result === "partly_confirmed" && asked ? ` They explained ${kept.filter((j) => j.kind === "finding" && !j.also).length} of the ${asked} things Torch asked about.` : ""}${p.described ? " The work was described, not uploaded, so Torch had only their words to go on." : ""}`,
    confirmed: pick("finding"), doubts,
    ask_next: topics.map((t) => `Ask them to walk you through ${t} live, with the work in front of you.`).slice(0, 3),
    evidence_count: p.evidence.length, dropped: p.judged.length - kept.length,
  };
}

export function buildReceipt(p: { title: string; field: string | null; skills: string[]; result: Result; judged: Judged[]; evidence: Evidence[]; described: boolean; origin: Receipt["origin"]; club: string | null; now: Date }): Receipt {
  const cited = new Set(p.judged.filter((j) => j.kept && j.kind === "finding").flatMap((j) => j.evidence));
  return {
    version: PROMPT_VERSION, headline: p.title, field: fieldLabel(p.field), skills: p.skills,
    described_only: p.described, origin: p.origin, club: p.club,
    confirmed: p.judged.filter((j) => j.kept && j.kind === "finding").map((j) => j.claim),
    evidence: p.evidence.filter((e) => p.result === "not_judged" || cited.has(e.label)).map((e) => ({ label: e.label, kind: e.kind, summary: e.summary })),
    date: p.now.toISOString().slice(0, 10), at: p.now.toISOString(),
  };
}

// ---------- Private info ----------

/** Private info in something they shared or said. Block-level leaks can't be kept as written. */
export function privateInfo(text: string): Leak[] {
  return text.trim() ? findLeaks(text) : [];
}

const SECRET = /\b(?:sk|pk|rk)[-_](?:[A-Za-z0-9]+[-_])*[A-Za-z0-9]{16,}|\b(?:ghp|gho|ghs|github_pat)_[A-Za-z0-9_]{16,}|\bxox[abps]-[A-Za-z0-9-]{10,}|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\bAIza[\w-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:password|passwd|secret|api[_ -]?key|token)\s*[:=]\s*["']?[^\s"',;]{8,}/gi;

/** What must not be shared as written. Confidential work gets the whole check. Any other work may have
 *  links and code in it, but a key or a password never belongs in an interview, so those always stop it. */
export function leaksIn(text: string, confidential: boolean): Leak[] {
  if (confidential) return privateInfo(text);
  return [...new Set(text.match(SECRET) ?? [])].map((t) => ({ kind: "secret" as const, level: "block" as const, text: t.length > 14 ? `${t.slice(0, 12)}…` : t, why: "This looks like a password or key." }));
}
export const blocks = (leaks: Leak[]) => leaks.some((l) => l.level === "block");
