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
    case "explain": return { ask: "Only you know why it's built this way.", body: "Torch looks at it and asks about three things you did. Your answers become a card you can send.", href: "/copilot#next", go: "Talk it through" };
    case "sign": return m.session.step === "ask" ? { ask: "Who saw it happen?", body: "Their name goes on it. It's one page for them, and they don't need an account.", href: "/copilot#next", go: "Ask them to sign" }
      : { ask: "What's finished on it so far?", body: "One thing that already works, and something that shows it. That's what someone can sign.", href: "/copilot#next", go: "Add the result" };
    case "aim": return { ask: "Where should this take you?", body: "Say what you're after, and your work gets lined up with it. Only you see it.", href: "/copilot", go: "Set your aim" };
    case "plan": return { ask: `You're aiming for ${m.goal}.`, body: "Torch can look for who's asking for work like yours.", href: "/opportunities", go: "Find them" };
    case "week": return { ask: m.title, body: m.how, href: "/opportunities", go: "See the plan" };
    case "question": return { ask: `Someone asked: “${m.question}”`, body: m.missing ? `Your record couldn't answer yet. What would: ${m.missing}.` : "Your record couldn't answer yet.", href: `/copilot?q=${encodeURIComponent(`Someone asked my record: "${m.question}". Help me add work that answers it.`)}`, go: "Answer it" };
    default: return null;
  }
}

/** What comes next for a piece someone picks themselves, from where it stands. */
export function nextFor(p: Piece): Next {
  const page = `/projects/${p.id}`;
  if (p.waiting) return { ask: p.waiting === 1 ? "One signature is on its way." : `${p.waiting} signatures are on their way.`, body: "You'll see it here the moment they answer. You can ask someone else in the meantime.", href: `${page}#milestones`, go: "See who you asked" };
  if (p.signed) return { ask: `${p.by || "Someone who saw it"} put their name on this.`, body: "It's ready to send. Or say what you've done on it since.", href: page, go: "Open it" };
  return { ask: "Nobody has signed this yet.", body: "Log one thing that works, then ask someone who saw it.", href: `${page}#milestones`, go: "Log a result" };
}
