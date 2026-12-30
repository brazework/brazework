import type { Proposal } from "@/lib/copilot-agent";
import type { CardOutcome } from "@/lib/ember-thread";
import { hostOf, linkIn, type Glance } from "@/lib/link-read";

// The four steps from "here's what I did" to a signed result, shown while Torch works on it
// (components/copilot/work-trail.tsx). Every step's state comes from something that really happened: a page
// that came back, a card that arrived, an ask the server sent. Nothing is on a timer, and a step that
// hasn't happened says so. Pure (tests/work-trail.test.ts).

export type StepState = "done" | "now" | "next" | "missed";
/** id: read, write, ask or sign here; a job names its own (lib/torch-jobs.ts). */
export type TrailStep = { id: string; state: StepState; label: string; note?: string };
export type Trail = { steps: TrailStep[]; glances: Glance[]; /** What the steps are, for a screen reader. */ label?: string };

export type TrailInput = {
  /** What they typed. */
  q: string;
  live: boolean;
  /** Photos or videos handed over with it. */
  files?: number;
  reads: Glance[];
  tools: string[];
  proposals: Proposal[];
  outcome?: CardOutcome;
  /** Torch is waiting for one answer from them. */
  asked?: boolean;
};

/** Torch finished without a card and ended on a question: the next step is the member's answer. */
export const endsAsking = (text: string) => /\?(["')\]*_]*)(\s|$)/.test(text);

const WORK = new Set(["milestone", "signature", "project"]);
/** The card in this answer that puts work on their record, if it made one. */
export const workCard = (proposals: Proposal[]) => proposals.find((p) => WORK.has(p.kind));
const READS = new Set(["read_link", "github_repo"]);

/** The steps to show, or null when this answer isn't about putting work on their record. */
export function workTrail({ q, live, files = 0, reads, tools, proposals, outcome, asked = false }: TrailInput): Trail | null {
  const card = workCard(proposals);
  const link = linkIn(q);
  const started = tools.some((t) => READS.has(t));
  // Without a card this is only a work answer once Torch has opened something of theirs, or is about to.
  if (!card && !reads.length && !(live && (link || started || files))) return null;

  const got = reads.filter((r) => !r.closed);
  const waitingOnPage = live && !card && !reads.length && (!!link || started);
  const read: TrailStep = waitingOnPage ? { id: "read", state: "now", label: link ? `Reading ${hostOf(link)}` : "Reading it" }
    : got.length ? { id: "read", state: "done", label: got[0].kind === "photo" ? "Looked at your photos" : "Read your link", note: got[0].read }
    : reads.length ? { id: "read", state: "missed", label: "Couldn't open it", note: reads[0].closed }
    : { id: "read", state: "done", label: "Read what you wrote" };

  const write: TrailStep = card ? { id: "write", state: "done", label: "Wrote your card" }
    : live && !waitingOnPage ? { id: "write", state: "now", label: "Writing your card" }
    : asked ? { id: "write", state: "now", label: "Needs one answer from you" }
    : { id: "write", state: "next", label: "Writes your card" };

  const sent = outcome?.state === "confirmed";
  const club = card?.kind === "milestone";
  // Logged without asking anyone: the card says so in its note (proposal-card.tsx `later`).
  const later = sent && (card?.kind === "project" || /without asking/.test(outcome?.note ?? ""));
  const gone = outcome?.state === "dismissed";
  const ask: TrailStep = !card || gone ? { id: "ask", state: "next", label: "You pick who saw it" }
    : later ? { id: "ask", state: "next", label: "Ask who saw it, any time" }
    : sent ? { id: "ask", state: "done", label: club ? `Sent to ${card.club_name}` : "Asked them to sign" }
    : { id: "ask", state: "now", label: club ? `Send it to ${card.club_name}` : "Pick who saw it" };
  const sign: TrailStep = sent && !later ? { id: "sign", state: "now", label: "Waiting for their yes" } : { id: "sign", state: "next", label: "Signed, on your record" };

  return { steps: [read, write, ask, sign], glances: reads };
}
