/** What someone already told Torch that reads like a result: their own sentences, best first, short enough to be one.
 *  "It ran 200 passes with no skipped steps" is what a person who was there can sign. Nothing is written for them. */
const HAPPENED = /\b(ran|passed|held|lasts?|lasted|dropped|fell|went from|cut|reached|measured|flew|survived|worked|stopped|finished|won|shipped|now|no (?:more|longer)?|without|zero)\b/i;
const NOT_A_RESULT = /\b(would|next time|could|might|plan|want|because|so that|the first version|at first|sagged|failed)\b/i;
export function saidResults(texts: string[], max = 3): string[] {
  const seen = new Set<string>(), out: { s: string; n: number }[] = [];
  for (const t of texts) for (const raw of t.split(/(?<=[.!?])\s+(?=[A-Z])|\n+/)) {
    const s = raw.trim().replace(/[.!]+$/, ""), k = s.toLowerCase();
    if (s.length < 15 || s.length > 110 || s.endsWith("?") || seen.has(k)) continue;
    seen.add(k);
    const n = (/\d/.test(s) ? 2 : 0) + (HAPPENED.test(s) ? 2 : 0) - (NOT_A_RESULT.test(s) ? 3 : 0);
    if (n >= 3) out.push({ s, n });
  }
  return out.sort((a, b) => b.n - a.n).slice(0, max).map((x) => x.s);
}
