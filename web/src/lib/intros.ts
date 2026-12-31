import type { SupabaseClient } from "@supabase/supabase-js";
// An introduction Torch is carrying between a person and a company (supabase/torch-introductions.sql, which holds every rule).
// Pure (tests/intros.test.ts): what each side reads, and the one thing it could do next.
export type Said = "met" | "next" | "hired" | "not_met" | "ended";
export type Intro = {
  id: string; side: "person" | "company"; state: "asked" | "offered" | "yes" | "no"; via: "company" | "person"; note: string; title: string; working_on: string; needs: string[]; company: string; uid: string; person: string;
  results: { id: string; title: string; by: string }[]; conversation_id: string | null; times: string[] | null; my_times: boolean | null; meets_at: string | null; i_say: Said | null; they_say: Said | null; created_at: string; answered_at: string | null;
  /** The person is a local test account (their headline starts with Sample): the card says so, never shown as real. */ sample?: boolean;
};

/** Marks the introductions whose person is a sample account, so a company never takes one for real. Local test data only; nothing in production matches. */
export async function markSamples<T extends { uid: string; sample?: boolean }>(db: SupabaseClient, list: T[]): Promise<T[]> {
  const uids = [...new Set(list.map((i) => i.uid).filter(Boolean))];
  if (!uids.length) return list;
  const { data } = await db.from("profiles").select("id").in("id", uids).like("headline", "Sample%");
  const sample = new Set(((data ?? []) as { id: string }[]).map((r) => r.id));
  return list.map((i) => (sample.has(i.uid) ? { ...i, sample: true } : i));
}
export type Move = "answer" | "wait_answer" | "offer_times" | "pick_time" | "wait_times" | "get_ready" | "say" | "done";

export function moveFor(i: Intro, now: number): Move {
  if (i.state === "no") return "done";
  if (i.state === "asked") return i.side === "person" ? "answer" : "wait_answer";
  if (i.state === "offered") return i.side === "company" ? "answer" : "wait_answer";
  if (i.i_say) return "done";
  if (i.meets_at) return Date.parse(i.meets_at) > now ? "get_ready" : "say";
  if (!i.times || !i.times.some((t) => Date.parse(t) > now)) return "offer_times";
  return i.my_times ? "wait_times" : "pick_time";
}
export const SAID: Record<Said, string> = { met: "We talked", next: "We're doing a next step", hired: "It led to a job", not_met: "It didn't happen", ended: "It ended there" };

/** Torch's words for where this stands, to whoever is reading. The other side is always named, and never guessed at. */
export function introSays(i: Intro, move: Move): string {
  const them = i.side === "person" ? i.company : i.person.split(" ")[0];
  switch (move) {
    case "answer": return i.side === "person" ? `${i.company} asked to talk to you.` : `${i.person} would like to talk about “${i.title}”.`;
    case "wait_answer": return i.side === "person" ? `I took your work to ${i.company}. They decide if they want to talk.` : `I asked ${them}. They decide.`;
    case "offer_times": return `You both said yes. Offer ${them} a few times to talk.`;
    case "pick_time": return `${them} offered ${i.times!.length === 1 ? "a time" : "these times"}. Pick one that works.`;
    case "wait_times": return `I passed your times to ${them}.`;
    case "get_ready": return `You're talking with ${them}.`;
    case "say": return `How did it go with ${them}?`;
    case "done": return i.state === "no" ? "This one ended with a not now." : i.they_say === "hired" && i.i_say === "hired" ? "You both say this led to a job." : i.i_say ? `You said: ${SAID[i.i_say].toLowerCase().replace("we're", "you're").replace(/^we /, "you ")}.` : "";
  }
}
/** The introductions that still want something from this side first, then the ones in motion. */
export const inOrder = (list: Intro[], now: number) => {
  const rank: Record<Move, number> = { answer: 0, pick_time: 1, say: 2, get_ready: 3, offer_times: 4, wait_times: 5, wait_answer: 6, done: 7 };
  return list.map((i) => ({ i, move: moveFor(i, now) })).sort((a, b) => rank[a.move] - rank[b.move] || Date.parse(b.i.created_at) - Date.parse(a.i.created_at));
};
