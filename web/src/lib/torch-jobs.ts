import type { Proposal } from "@/lib/copilot-agent";
import type { CardOutcome } from "@/lib/ember-thread";
import type { StepState, Trail, TrailStep } from "@/lib/work-trail";

// Jobs: what a member hands Torch whole, instead of asking one question at a time. Torch works through the steps
// itself (reads their signed work, checks the openings, writes the note) and stops where a yes is needed. The
// steps on screen (components/copilot/work-trail.tsx) come from what really happened: a lookup that ran, a card
// that arrived, a yes the member gave. The job is known by its words, so a saved chat shows its steps again.
// Pure (tests/torch-jobs.test.ts).

export type JobId = "openings" | "research" | "signed" | "resume";
/** `finish`: the ask waits in the box for the member to add the rest. */
export type Job = { id: JobId; title: string; does: string; ask: string; finish?: true };

export const JOBS: Job[] = [
  { id: "openings", title: "Go after an opportunity", does: "Checks every opening against your signed work, writes your note for the best fit, and gets it ready to send.",
    ask: "Find the opening my signed work fits best, write my note for it, and get my proof ready to send." },
  { id: "research", title: "Research a company", does: "Reads what they're working on now, with sources, then shows which of your signed results they'd care about and what's missing.",
    ask: "Research ", finish: true },
  { id: "signed", title: "Get my work signed", does: "Finds finished work nobody has signed, writes the ask, and moves to the next one when you say yes.",
    ask: "Find finished work on my record that nobody has signed yet, and draft the ask for the strongest one. When I confirm it, do the next one." },
  { id: "resume", title: "Build my résumé", does: "Turns what people signed into lines you can paste, strongest first, and says what's missing.",
    ask: "Write my résumé lines from my signed work, strongest first, and tell me the one thing worth getting signed next." },
];

export const jobFor = (question: string) => JOBS.find((j) => (j.finish ? /^research\s+\S/i.test(question.trim()) : j.ask === question.trim())) ?? null;

export type JobInput = { live: boolean; tools: string[]; proposals: Proposal[]; outcome?: CardOutcome; /** Words Torch has written so far. */ text: string };

const READ = new Set(["my_record", "my_profile", "find_opportunities"]);

/** The card a job ends in, if Torch got that far. */
export const jobCard = (job: Job, proposals: Proposal[]) =>
  proposals.find((p) => (job.id === "openings" ? p.kind === "apply" : job.id === "signed" && (p.kind === "signature" || p.kind === "milestone")));

export function jobTrail(job: Job, { live, tools, proposals, outcome, text }: JobInput): Trail {
  const card = jobCard(job, proposals);
  const read = tools.some((t) => READ.has(t)), looked = tools.includes("find_opportunities"), wrote = !!text.trim();
  const said = outcome?.state === "confirmed", no = outcome?.state === "dismissed";
  // A step that has happened is done; the first that hasn't is what Torch is on now, or never got to.
  const walk = (steps: { id: string; done: boolean; label: string; doing: string; not: string }[]): TrailStep[] => {
    let open = false;
    return steps.map((s) => {
      const state: StepState = s.done ? "done" : open ? "next" : live ? "now" : "missed";
      if (!s.done) open = true;
      return { id: s.id, state, label: state === "done" ? s.label : state === "missed" ? s.not : s.doing };
    });
  };
  // The member's own step: waiting for their yes, given, or turned down.
  const yes = (now: string, done: string): TrailStep =>
    said ? { id: "yes", state: "done", label: done } : no ? { id: "yes", state: "missed", label: "You said no" } : { id: "yes", state: card && !live ? "now" : "next", label: now };

  if (job.id === "openings") {
    const steps = walk([
      { id: "read", done: read && (looked || !live), label: "Read your signed work", doing: "Reading your signed work", not: "Nothing signed yet" },
      { id: "look", done: looked && (!!card || !live || wrote), label: "Checked the openings", doing: "Checking the openings", not: "Didn't get to the openings" },
      { id: "write", done: !!card, label: "Wrote your note", doing: "Writing your note", not: "Nothing to send yet" },
    ]);
    return { label: "From your signed work to an opening", glances: [], steps: [...steps, yes("Your yes sends it", "Sent")] };
  }
  if (job.id === "signed") {
    const steps = walk([
      { id: "read", done: read && (!!card || !live || wrote), label: "Read your record", doing: "Reading your record", not: "Couldn't read your record" },
      { id: "write", done: !!card, label: "Wrote the ask", doing: "Writing the ask", not: "Nothing to ask for yet" },
    ]);
    return { label: "From finished work to a signature", glances: [], steps: [...steps, yes("Your yes sends it", "Asked"), { id: "sign", state: said ? "now" : "next", label: said ? "Waiting for them" : "They sign" }] };
  }
  if (job.id === "research") return { label: "From a company to your best angle", glances: [], steps: walk([
    { id: "read", done: read, label: "Read your signed work", doing: "Reading your signed work", not: "Didn't read your record" },
    { id: "look", done: tools.includes("web_search") && (wrote || !live), label: "Searched the web", doing: "Searching the web", not: "Didn't search the web" },
    { id: "write", done: wrote && !live, label: "Wrote your brief", doing: "Writing your brief", not: "Nothing to write from yet" },
  ]) };
  return { label: "From signed work to a résumé", glances: [], steps: walk([
    { id: "read", done: read && (wrote || !live), label: "Read your signed work", doing: "Reading your signed work", not: "Nothing signed yet" },
    { id: "write", done: wrote && !live, label: "Wrote your lines", doing: "Writing your lines", not: "Nothing to write from yet" },
  ]) };
}

const BRIEF: Record<JobId, string> = {
  openings: "Read their signed work and the openings (my_record and find_opportunities) before you say anything. Take the best fit they haven't already sent proof to, and prepare it with propose_apply. In two short sentences, say which opening it is, what their signed work shows for it, and what isn't shown yet. If every opening is already sent or none fits, say which, and name the one result worth getting signed next.",
  research: "Read their record (my_record) and search the web for the company or role they named: what it makes, what it's working on now, and what its engineers or teams are judged on. If the name could be more than one company, ask which. Then write a brief of at most 250 words under four bold labels: **What they're working on**, **What fits from your record** (only signed results, each with who signed it), **What's missing**, and **Two questions to ask them**. If nothing on the record is signed, say so under the second label.",
  signed: "Read their record (my_record and my_profile) before you say anything. Take the strongest finished result nobody has signed and prepare the ask: propose_signature for a person who saw it, propose_milestone for their club. If more are waiting, set then to \"ask for the next one\". Say in one sentence why you started with that one. If everything finished is already signed, say so, and ask what they finished since.",
  resume: "Read their record (my_record) before you say anything. Write up to six lines from signed results only, strongest first, each opening with what they did and its number, with who signed it at the end in parentheses. Then one sentence: the one result worth getting signed next. If nothing is signed yet, say so and say how to get the first one signed.",
};
/** What Torch is told when a member hands it a job (api/copilot/route.ts). `asks`: their questions, oldest first. */
export function jobBrief(asks: string[]): string {
  const job = asks.map((q) => q.trim()).filter(Boolean).map(jobFor).at(-1);
  return job ? `They gave you a job: ${job.title}. Work through it yourself, start to finish, without asking questions you can answer with a lookup. ${BRIEF[job.id]} Always write those words: never end on a card or suggestions alone.` : "";
}
