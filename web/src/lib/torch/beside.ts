import type { Brief, BriefQuestion } from "@/lib/torch/brief";

export type BriefWork = { id: string; title: string; by: string };
const words = (s: string) => new Set((s.toLowerCase().match(/[a-z]{4,}|\d+(?:\.\d+)?/g) ?? []).map((w) => w.replace(/(ing|ed|es|s)$/, "")).filter((w) => !ANY.has(w)));
// Words any engineering work shares: they don't make a picture the one a question is about.
const ANY = new Set(["test", "pass", "work", "result", "design", "build", "built", "made", "part", "first", "with", "from", "that", "this", "system"]);

/** Which signed result each question sits beside: the one whose words it shares the most, counting what the brief is about.
 *  None when nothing is shared, and a result already shown isn't shown again. Pure (tests/beside.test.ts). */
export function besideWork(questions: BriefQuestion[], answers: Brief["answers"], work: BriefWork[], about: string): (BriefWork | null)[] {
  const used = new Set<string>();
  return questions.map((q) => {
    const a = q.about ? answers[q.about - 1] : null, want = words([q.ask, q.why ?? "", a?.topic ?? "", a?.line ?? "", about].join(" "));
    const best = work.filter((w) => !used.has(w.id)).map((w) => ({ w, n: [...words(w.title)].filter((x) => want.has(x)).length })).sort((x, y) => y.n - x.n)[0];
    if (!best?.n) return null;
    used.add(best.w.id);
    return best.w;
  });
}
