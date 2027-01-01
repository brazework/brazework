import type { Move } from "@/lib/torch/lead";
import type { Piece } from "./my-work";

/** One thing to do, in the words Home says it in, and the one button for it. */
export type Next = { ask: string; body: string; href: string; go: string };

/** The piece of work a step is about, if it's about one. */
export const aboutWork = (m: Move): string => (m.step === "explain" ? m.project.id : m.step === "sign" ? m.session.project.id : "");

/** Home's one next step (lib/torch/lead.ts picks it). Whatever Torch does with you happens on Torch's page. */
export function nextWords(m: Move): Next | null {
  switch (m.step) {
    case "talk": return { ask: m.title, body: m.body, href: m.href, go: m.go };
    case "opening": return { ask: `${m.org} is asking for work like yours.`, body: `“${m.result}” shows ${m.need}, for their ${m.role} opening. The note is written. You decide if it goes.`, href: `/opportunities#role-${m.roleId}`, go: "Read the note" };
    case "resume": return { ask: "You stopped partway.", body: `What you said about ${m.title} is saved. Pick it up at the next question.`, href: "/copilot#next", go: "Pick it up" };
    case "explain": return { ask: "Be ready when someone asks about it.", body: "Torch looks at it and asks about three things you did. Your answers become a card you can send.", href: "/copilot#next", go: "Talk it through" };
    case "sign": return m.session.step === "ask" ? { ask: "Who saw it happen?", body: "Their name goes on it. It's one page for them, and they don't need an account.", href: "/copilot#next", go: "Ask them to sign" }
      : { ask: "What's finished on it so far?", body: "One thing that already works, and something that shows it. That's what someone can sign.", href: "/copilot#next", go: "Add the result" };
    case "aim": return { ask: "Where should this take you?", body: "Say what you're after, and your work gets lined up with it. Only you see it.", href: "/copilot", go: "Set your aim" };
    case "plan": return { ask: `You're aiming for ${m.goal}.`, body: "Torch can look for who's asking for work like yours.", href: "/opportunities", go: "Find them" };
    case "week": return { ask: m.title, body: m.how, href: "/opportunities", go: "See the plan" };
    case "question": return { ask: `Someone asked: “${m.question}”`, body: m.missing ? `Your record couldn't answer yet. What would: ${m.missing}.` : "Your record couldn't answer yet.", href: `/copilot?q=${encodeURIComponent(`Someone asked my record: "${m.question}". Help me add work that answers it.`)}`, go: "Answer it" };
    default: return null;
  }
}

/** A build nobody has been asked about comes before talking it through: a name on it is what makes the rest count. */
export const unsigned = (m: Move, work: Piece[]): Piece | undefined =>
  m.step === "explain" || m.step === "sign" ? work.find((p) => !p.signed && !p.waiting && (p.cover || p.files)) : undefined;
export const askAbout = (p: Piece): Next => ({ ask: "Who saw it work?", body: "", href: `/projects/${p.id}`, go: "Ask them to sign" });
