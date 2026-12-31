import type { Proposal } from "@/lib/copilot-agent";
import type { ProofMedia } from "@/lib/proof-media";
import { MAX_TURN, type CardOutcome, type OfferedChoice, type ThreadTurn } from "@/lib/ember-thread";

// The Ask Torch bar at the top of every signed-in page (components/ember/ask-bar.tsx): which page it's
// on, when "/" may jump to it, and what an approve card's buttons say there. Pure, so the browser, the
// server and tests share it (tests/ember-bar.test.ts).

export const ASK_PLACEHOLDER = "Ask Torch, or tell it what you did…";

/** On Home, where the box is the page's main thing. */
export const HOME_PLACEHOLDER = "Paste a link, or say what you did…";

// Hand a question to the Ask Torch bar from anywhere on the page (the goal card's "Do it with Torch"):
// the bar asks it and its answer, with its cards to approve, opens right there. Client only.
export const TORCH_ASK = "torch:ask";
/** Open Torch's box where you are: empty, or on a conversation from before. */
export const TORCH_OPEN = "torch:open";
export const openTorch = (chat = "") => window.dispatchEvent(new CustomEvent<string>(TORCH_OPEN, { detail: chat }));
export function askTorch(text: string): void {
  if (typeof window === "undefined" || !text.trim()) return;
  window.dispatchEvent(new CustomEvent<string>(TORCH_ASK, { detail: text.trim() }));
}

export type PageKind = "project" | "club" | "event" | "person" | "card" | "brief" | "place";
export type PageRef = { kind: PageKind; id: string };

/** Ids as they appear in a path: anything else (spaces, encoded characters, too long) is no page. */
export const PAGE_ID = /^[A-Za-z0-9_-]{1,64}$/;

const ROOTS: Record<string, PageKind> = { projects: "project", c: "club", events: "event" };

/**
 * The project, club or event a path is about, so Torch can act on it ("I got the PID loop stable" on a
 * project page drafts into that project). Only the id leaves the browser; the server looks the title up
 * as the member, so an id they can't read tells Torch nothing.
 */
export function pageContext(path: string): PageRef | null {
  const [root, id] = path.replace(/[?#].*$/, "").split("/").filter(Boolean);
  const kind = root ? ROOTS[root] : undefined;
  if (!kind || !id || !PAGE_ID.test(id)) return null;
  // Not a page about one thing: /projects/new, /events/new.
  if (id === "new") return null;
  return { kind, id };
}

const LISTS: [string, string][] = [
  ["/projects", "projects"], ["/opportunities", "openings"], ["/profile", "profile"], ["/work/receipts", "cards"], ["/dashboard", "progress"], ["/communities", "groups"],
  ["/events", "events"], ["/notifications", "notifications"], ["/network", "people"], ["/talent", "builders"], ["/employers/roles", "company-interviews"], ["/org", "company"],
];

/** Everything Torch's box can know it's looking at: the pages above, a person, a card, a company's brief, and the lists. */
export function hereOf(path: string): PageRef | null {
  const at = path.replace(/[?#].*$/, "").replace(/(.)\/$/, "$1");
  const one = pageContext(at);
  if (one) return one;
  const m = /^\/(u|work\/receipts|employers\/interviews)\/([A-Za-z0-9_-]{8,64})$/.exec(at);
  if (m) return { kind: m[1] === "u" ? "person" : m[1] === "work/receipts" ? "card" : "brief", id: m[2] };
  const list = LISTS.find(([p]) => at === p);
  return list ? { kind: "place", id: list[1] } : null;
}

type KeyLike = { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean; target: { tagName?: string; isContentEditable?: boolean } | null };

/** "/" jumps to the bar, unless the member is typing somewhere (then it's just a slash). */
export function askShortcut(e: KeyLike): boolean {
  if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return false;
  const t = e.target;
  if (!t) return true;
  return !t.isContentEditable && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName ?? "");
}

/**
 * What a card's buttons say. In the page under the bar a card is short (Edit opens its fields) and its
 * buttons say what happens; on Torch's page it stays as it was.
 */
export function cardLabels(kind: string, inline: boolean): { confirm: string; edit: string | null; dismiss: string } {
  // Asking a person to sign sends an email, so its button says so everywhere.
  if (!inline) return { confirm: kind === "signature" ? "Ask them to sign" : kind === "goal" ? "Set this goal" : kind === "memory" ? "Remember this" : kind === "apply" ? "Send it" : "Confirm", edit: null, dismiss: "Dismiss" };
  return { confirm: kind === "milestone" ? "Log and send to club" : kind === "signature" ? "Ask them to sign" : kind === "goal" ? "Set this goal" : kind === "memory" ? "Remember this" : kind === "apply" ? "Send it" : "Confirm", edit: "Edit", dismiss: "Not now" };
}

/**
 * New work with nothing to back it yet: the card asks for a photo, a video or a link, and can't ask anyone
 * to sign until it has one (addMilestone refuses it too). `added`: photos and videos picked on the card.
 */
export function cardNeedsProof(p: Proposal, added: ProofMedia[] = []): boolean {
  if (p.kind !== "milestone" && p.kind !== "signature") return false;
  if (p.kind === "signature" && p.milestone_id) return false;
  return !p.media?.length && !added.length && !/^https:\/\/\S+$/i.test(p.evidence.trim());
}

/**
 * A card in the page, before Edit: what it will do in a line or two, so the page doesn't fill with form
 * fields. null for kinds that are already short (join, follow, RSVP, teammate, review): they show as
 * they always have.
 */
export function cardSummary(p: Proposal, asks = false): { title: string; lines: string[]; link: string } | null {
  const cut = (s: string, n = 160) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
  switch (p.kind) {
    case "milestone": return { title: p.title, lines: [`On ${p.new_project ? "a new project, " : ""}${p.project_title}, for ${p.club_name} to sign`, ...(p.detail ? [cut(p.detail)] : [])], link: p.evidence };
    // With no address yet the card opens with its fields, so the member can type one.
    // `asks`: the card shows that one box itself, under its summary.
    case "signature": return asks ? { title: p.title, lines: [`On ${p.new_project ? "a new project, " : ""}${p.project_title}${p.achieved_on ? ` · ${new Date(`${p.achieved_on}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` : ""}`, ...(p.detail ? [cut(p.detail)] : [])], link: p.evidence } : p.email ? { title: p.title, lines: [`On ${p.new_project ? "a new project, " : ""}${p.project_title}, for ${p.email} to sign`, ...(p.detail ? [cut(p.detail)] : [])], link: p.evidence } : null;
    case "post": return { title: cut(p.body), lines: p.tags.length ? [p.tags.map((t) => `#${t}`).join(" ")] : [], link: "" };
    case "club_post": return { title: cut(p.body), lines: [`In ${p.club_name}. Only the club sees it.`], link: "" };
    case "club": return { title: `Start ${p.name}`, lines: [cut(p.about), [p.club_type === "study" ? `Study group${p.course ? ` for ${p.course}` : ""}${p.term ? ` · ${p.term}` : ""}` : p.club_type === "project" ? "Project team" : "Field community", p.privacy === "approval" ? "you approve who joins" : "anyone can join"].join(" · ")], link: "" };
    case "project": return { title: p.title, lines: p.summary ? [cut(p.summary)] : [], link: p.link };
    case "message": return { title: cut(p.body), lines: [`To ${p.name}`], link: "" };
    case "event": return { title: p.title, lines: [`For ${p.club_name}${p.location ? ` · ${p.location}` : ""}`], link: "" };
    case "memory": return { title: `Remember: ${cut(p.body, 120)}`, lines: ["Carries over to your next chats. Forget it any time in Settings."], link: "" };
    case "goal": return { title: `Work toward ${p.title}`, lines: p.why ? [cut(p.why)] : [], link: "" };
    case "project_edit": return { title: `Update ${p.project_title}`, lines: [["summary", "details", "link", "specs"].filter((k) => p[k as keyof typeof p] !== undefined).map((k) => (k === "details" ? "write-up" : k)).join(", ")], link: "" };
    default: return null;
  }
}

// ---------- The bar keeps its thread ----------
// The bar used to send each question alone, so a follow-up tapped under an answer ("Draft the post")
// reached Torch with no idea what that answer said. It now sends the exchange it's showing, with what
// happened to each answer's cards (lib/ember-thread.ts).

/** The most turns the bar sends back: the request allows 12 messages, a question and an answer each. */
export const BAR_TURNS = 10; // exchanges, so 20 messages (BRA-66: was 6)

/** One exchange in the bar: what the member said, Torch's words (follow-up marker removed), its cards. */
// `follow`: Torch carried on by itself after a yes; `q` is empty when a confirmed card set it going.
export type BarTurn = { q: string; text: string; cards: CardOutcome[]; choice?: OfferedChoice; follow?: boolean; looked?: string[] };

/**
 * The bar's exchange as history, oldest first. A turn with no answer (it failed, or was stopped before
 * a word came) is left out whole, so questions and answers still alternate.
 */
export function barHistory(turns: BarTurn[]): ThreadTurn[] {
  return turns.filter((t) => (t.q.trim() || t.follow) && t.text.trim()).slice(-BAR_TURNS).flatMap((t): ThreadTurn[] => [
    { role: "user", content: t.q.slice(0, MAX_TURN), ...(t.follow ? { follow: true } : {}) },
    { role: "assistant", content: t.text.slice(0, MAX_TURN), ...(t.cards.length ? { cards: t.cards } : {}), ...(t.choice ? { choice: t.choice } : {}), ...(t.looked?.length ? { looked: t.looked.slice(0, 20) } : {}) },
  ]);
}

/** Marks which of the offered answers the member tapped, on the turn that offered them. */
export function pickedFrom(choice: OfferedChoice | undefined, tapped: string | undefined): OfferedChoice | undefined {
  if (!choice) return undefined;
  return tapped && choice.options.includes(tapped) ? { ...choice, picked: tapped } : choice;
}

/** The next steps Torch gave on the cards the member confirmed: what "Carry on" would do. */
export function carryOnSteps(cards: CardOutcome[]): string[] {
  return cards.filter((c) => c.state === "confirmed" && c.then).map((c) => c.then!).slice(0, 3);
}

/** Free follow turns left, as the page guesses it for its labels (the database decides). */
export const FOLLOWS_PER_ASK = 3;
export function followsAfter(left: number, follow: boolean, refused: boolean): number {
  if (refused) return 0;
  return follow ? Math.max(0, left - 1) : FOLLOWS_PER_ASK;
}
