import type { Match, Need } from "@/lib/matching";

// Torch guides the person hiring (2027-01-01): for each thing they said they need, the signed work that shows it, where to
// start, and what nobody has shown yet. By rule, from the same reasons the page lists, so it can't say more than they do.

export type Guide = { /** What they said they need. */ need: string; /** Nobody's signed work shows it yet. */ title?: string; by?: string; say: string };
const and = (x: string[]) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x.at(-1)}`), low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

export function guideFor(need: Pick<Need, "needs">, list: Match[]): Guide[] {
  const shows = (m: Match, n: string) => { const r = m.reasons.find((x) => x.need === n); return r?.result ? m.person.results.find((x) => x.id === r.result) : undefined; };
  let started = false;
  return need.needs.map((n) => {
    const m = list.find((x) => shows(x, n)), work = m && shows(m, n);
    if (!m || !work) return { need: n, say: "Nobody’s signed work shows this yet. I look again each time new work is signed." };
    const rest = need.needs.filter((x) => x !== n), also = rest.filter((x) => shows(m, x)), not = rest.filter((x) => !shows(m, x));
    const lead = started ? "" : "Start here. ";
    started = true;
    return { need: n, title: work.title, by: work.by, say: `${lead}${also.length ? `The same person’s signed work also shows ${and(also.map(low))}. ` : ""}${not.length ? `Nothing signed shows they’ve ${also.length ? "done the rest" : "done the others"} yet, so bring that up when you talk.` : "That’s everything you asked for."}` };
  });
}

/** What Torch says over the people it found: where to start, and what none of them has shown. */
export function guideLine(need: Pick<Need, "needs">, three: Match[]): string {
  const g = guideFor(need, three), first = three[0]?.reasons.find((r) => r.result), work = three[0]?.person.results.find((r) => r.id === first?.result), none = g.filter((x) => !x.title).map((x) => `“${low(x.need)}”`);
  if (!work) return "";
  const start = three.length > 1 ? `I’d start with “${work.title}”. ` : "";
  // A long list repeats what each card already marks "Not shown yet".
  if (none.length > 2) return `${start}${none.length} of the ${need.needs.length} things you asked for aren’t in anyone’s signed work yet. They’re marked below, so bring them up when you talk.`;
  return `${start}${none.length ? `Nobody’s signed work shows ${and(none)} yet, so bring that up when you talk.` : three.length > 1 ? "Between them, their signed work shows everything you asked for." : "Their signed work shows everything you asked for."}`;
}
