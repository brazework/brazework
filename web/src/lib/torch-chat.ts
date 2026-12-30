import type { Proposal, Segment } from "@/lib/copilot-agent";
import type { ChatSummary } from "@/lib/copilot-chats";
import { CARD_LABEL, cardsOf, type CardOutcome, type OfferedChoice } from "@/lib/ember-thread";
import type { Glance } from "@/lib/link-read";
import { workCard } from "@/lib/work-trail";

// One conversation with Torch, as its page (app/(app)/copilot) and the box on every other page
// (components/ember/ask-bar.tsx) both hold it. Pure (tests/torch-chat.test.ts).

// `outcomes`: a saved chat's cards and what happened to them (a live answer has `proposals` instead).
export type TorchMsg = { role: "user" | "assistant"; content: string; tools?: string[]; proposals?: Proposal[]; segments?: Segment[]; reads?: Glance[]; files?: number; cards?: string[]; next?: string[]; outcomes?: CardOutcome[]; choice?: OfferedChoice; follow?: boolean };
/** What happened to each card on screen, by the card's id (lib/ember-thread.ts). */
export type Done = Record<string, CardOutcome>;

export const cardsFor = (m: TorchMsg, done: Done): CardOutcome[] => [...(m.outcomes ?? []), ...(m.proposals?.length ? cardsOf(m.proposals, done) : [])];

const settled = (o?: CardOutcome) => o?.state === "confirmed" || o?.state === "dismissed";

/** A conversation moving to another page: a card that was already answered goes as a record of what
 *  happened, never as a live card, so it can't be confirmed twice. */
export function forHandoff(msgs: TorchMsg[], done: Done): TorchMsg[] {
  return msgs.map((m) => {
    const shut = (m.proposals ?? []).filter((p) => settled(done[p.id]));
    if (!shut.length) return m;
    const gone = new Set(shut.map((p) => p.id));
    const work = workCard(m.proposals ?? []);
    const { reads, ...rest } = m;
    return {
      ...rest,
      // The live steps belong to a live card; once it's answered the record under it says what happened.
      ...(reads && !(work && gone.has(work.id)) ? { reads } : {}),
      proposals: m.proposals!.filter((p) => !gone.has(p.id)),
      segments: m.segments?.filter((s) => s.type === "text" || !gone.has(s.proposal.id)),
      cards: [...(m.cards ?? []), ...shut.map((p) => CARD_LABEL[p.kind])],
      outcomes: [...(m.outcomes ?? []), ...cardsOf(shut, done)],
    };
  });
}

/** Whether the last question can be edited or asked again: it was typed, and nothing it led to was confirmed. */
export function canRedo(msgs: TorchMsg[], done: Done): boolean {
  const [q, a] = msgs.slice(-2);
  return q?.role === "user" && !q.follow && !!q.content.trim() && a?.role === "assistant" && !cardsFor(a, done).some((c) => c.state === "confirmed");
}

/** Your chats whose name has every word you typed, in any order. */
export function findChats(list: ChatSummary[], typed: string): ChatSummary[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  return words.length ? list.filter((c) => words.every((w) => (c.title || "New chat").toLowerCase().includes(w))) : list;
}

/** What a new chat is called: its first question, cut at a word. */
export function chatTitle(first: string, max = 60): string {
  const t = first.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t || "New chat";
  const cut = t.slice(0, max);
  return `${(/\s/.test(cut) ? cut.replace(/\s+\S*$/, "") : cut).replace(/[\s.,;:!?-]+$/, "")}…`;
}

/** What this chat has made and opened, for the overview beside it. */
export function chatOverview(msgs: TorchMsg[], done: Done): { cards: CardOutcome[]; opened: Glance[] } {
  const seen = new Set<string>();
  return {
    cards: msgs.flatMap((m) => (m.role === "assistant" ? cardsFor(m, done) : [])),
    opened: msgs.flatMap((m) => m.reads ?? []).filter((g) => { const k = g.url ?? g.title; if (g.closed || seen.has(k)) return false; seen.add(k); return true; }),
  };
}

// The box's conversation on its way to Torch's page. Held in the tab's memory, for one move only.
export type Handoff = { msgs: TorchMsg[]; done: Done; chatId: string | null };
let held: Handoff | null = null;
export const giveChat = (h: Handoff) => { held = h; };
export const takeChat = (): Handoff | null => { const h = held; held = null; return h; };
