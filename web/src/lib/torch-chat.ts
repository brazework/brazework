import type { Proposal, Segment } from "@/lib/copilot-agent";
import type { ChatSummary, SavedMsg } from "@/lib/copilot-chats";
import { CARD_LABEL, HISTORY_TURNS, MAX_CARDS, MAX_TURN, cardTitle, cardsOf, type CardOutcome, type OfferedChoice, type ThreadTurn } from "@/lib/ember-thread";
import type { Glance } from "@/lib/link-read";

// One conversation with Torch, as its page (app/(app)/copilot) and the box on every other page
// (components/ember/ask-bar.tsx) both hold it. Pure (tests/torch-chat.test.ts).

// `outcomes`: a saved chat's cards and what happened to them (a live answer has `proposals` instead).
export type TorchMsg = { role: "user" | "assistant"; content: string; tools?: string[]; proposals?: Proposal[]; segments?: Segment[]; reads?: Glance[]; files?: number; cards?: string[]; next?: string[]; outcomes?: CardOutcome[]; choice?: OfferedChoice; follow?: boolean; about?: SavedMsg["about"]; /** A project whose photo, video or 3D model this message shows. */ work?: string; /** An interview that happened here, by its id ("" until it has one). */ talk?: string };
/** What happened to each card on screen, by the card's id (lib/ember-thread.ts). */
export type Done = Record<string, CardOutcome>;

export const cardsFor = (m: TorchMsg, done: Done): CardOutcome[] => [...(m.outcomes ?? []), ...(m.proposals?.length ? cardsOf(m.proposals, done) : [])];

const settled = (o?: CardOutcome) => o?.state === "confirmed" || o?.state === "dismissed";

const WORDS_ONLY = new Set(["post", "club_post", "message"]); // their "title" is their words, which change when it's redrafted

const wordsOf = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{N}.]{2,}/gu) ?? []);
/** The same draft again: on the same project, with nearly all the words of the shorter title in the longer one. */
function sameCard(a: Proposal, b: Proposal): boolean {
  if ("project_id" in a && "project_id" in b && a.project_id !== b.project_id) return false;
  const [s, l] = [wordsOf(cardTitle(a)), wordsOf(cardTitle(b))].sort((x, y) => x.size - y.size);
  return s.size > 0 && [...s].filter((w) => l.has(w)).length / s.size >= 0.8;
}

/** Cards Torch has since prepared again with more on them: the newer one takes their place. */
export function replacedCards(answers: (Proposal[] | undefined)[], done: Done): Set<string> {
  const gone = new Set<string>(), newer: Proposal[] = [];
  for (const cards of [...answers].reverse()) {
    for (const p of cards ?? []) {
      if (done[p.id]) continue; // answered: it stays as the record of what happened
      if (newer.some((n) => n.kind === p.kind && (WORDS_ONLY.has(p.kind) || sameCard(n, p)))) gone.add(p.id);
    }
    newer.push(...(cards ?? []));
  }
  return gone;
}

/** One answer's cards as they're saved: a card still waiting for a yes is kept whole, so the draft is there when they
 *  come back. One they answered is kept only as what happened, so it can't be confirmed twice. */
export function savedCardsOf(proposals: Proposal[] | undefined, done: Done, gone: Set<string> = new Set()): Pick<SavedMsg, "cards" | "outcomes" | "open"> {
  const now = (proposals ?? []).filter((p) => !gone.has(p.id)), open = now.filter((p) => !settled(done[p.id])), shut = now.filter((p) => settled(done[p.id]));
  return { cards: shut.map((p) => CARD_LABEL[p.kind]), outcomes: cardsOf(shut, done), ...(open.length ? { open } : {}) };
}
/** A saved message, live again. */
export const fromSaved = ({ open, ...m }: SavedMsg): TorchMsg => ({ ...m, ...(open?.length ? { proposals: open } : {}) });

/** The conversation as it's kept: words, what became of each card, drafts still waiting, and the work and interviews in it. */
export function savedOf(msgs: TorchMsg[], done: Done): SavedMsg[] {
  const gone = replacedCards(msgs.map((m) => m.proposals), done);
  return msgs.filter((m) => m.content.trim() || m.follow).map((m): SavedMsg => {
    const now = savedCardsOf(m.proposals, done, gone);
    return {
      role: m.role, content: m.content, ...(m.about ? { about: m.about } : {}), ...(m.tools ? { tools: m.tools } : {}),
      ...(m.role === "assistant" ? { cards: [...(m.cards ?? []), ...(now.cards ?? [])], outcomes: [...(m.outcomes ?? []), ...(now.outcomes ?? [])], ...(now.open ? { open: now.open } : {}) } : {}),
      ...(m.choice ? { choice: m.choice } : {}), ...(m.follow ? { follow: true } : {}), ...(m.next?.length ? { next: m.next } : {}), ...(m.work ? { work: m.work } : {}), ...(m.talk ? { talk: m.talk } : {}),
    };
  });
}

/** The conversation as Torch reads it: the last messages, starting with something the person said. */
export function historyOf(msgs: TorchMsg[], done: Done): ThreadTurn[] {
  const gone = replacedCards(msgs.map((m) => m.proposals), done);
  const turns = msgs.filter((m) => m.content.trim() || m.follow || m.proposals?.length).slice(-HISTORY_TURNS).map((m): ThreadTurn => {
    const cards = m.role === "assistant" ? cardsFor({ ...m, proposals: m.proposals?.filter((p) => !gone.has(p.id)) }, done).slice(0, MAX_CARDS) : [];
    return { role: m.role, content: m.content.slice(0, MAX_TURN), ...(cards.length ? { cards } : {}), ...(m.choice ? { choice: m.choice } : {}), ...(m.follow ? { follow: true } : {}), ...(m.role === "assistant" && m.tools?.length ? { looked: m.tools.slice(0, 20) } : {}) };
  });
  const first = turns.findIndex((t) => t.role === "user");
  return first < 0 ? [] : turns.slice(first);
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
