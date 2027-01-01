// A project in a few seconds, in its builder's own words: what broke, the fix and the result, picked out of what they wrote.
// Nothing is written for them. When their words don't tell it that way, there are no parts and the page shows the words
// as they are. Pure (tests/in-short.test.ts).
export type Part = { kind: "broke" | "fix" | "result"; text: string };

const BROKE = /\b(sag(ged|s)?|broke|broken|crack(ed|s)?|fail(ed|s|ure)?|tore|torn|snapped|slipp(ed|ing)|stripped|leak(ed|s)?|warped|stall(ed|s)?|shook|shak(es|ing)|overheat(ed|s)?|drain(ed|s)?|didn't (work|hold|fit)|couldn't|wouldn't|too (hot|weak|heavy|slow|thin)|racked|went green)\b/i;
const FIX = /\b(so (i|we)|(i|we) (moved|changed|switched|thickened|rewrote|redesigned|replaced|added|rebuilt|re-?printed|turned|swapped)|now uses?)\b/i;
const RESULT = /\b(held|holds|passed|ran|runs|reached|lasts?|lasted|survived|landed|yield|within|works now|carried|lifted)\b/i;
const cap = (s: string) => { const t = s.trim().replace(/^[,;\s]+/, ""); return t ? t[0].toUpperCase() + t.slice(1) : t; };
const end = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const sentences = (s: string) => s.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+(?=[A-Z0-9“"])/).filter(Boolean);

/** Two lines that say the same thing. */
export const same = (a: string, b: string) => plain(a) === plain(b);
/** The write-up without a first sentence that only repeats the title. */
export function withoutTitle(title: string, words: string): string {
  const all = sentences(words);
  return all.length && plain(all[0]) === plain(title) ? all.slice(1).join(" ") : words.trim();
}

/** All three, or nothing: two out of three reads as if something is being held back. */
export function inShort(words: string): Part[] {
  let broke = "", fix = "", result = "";
  for (const s of sentences(words)) {
    const cut = /,? so (?=(i|we)\b)/i.exec(s);
    if (!broke && cut && BROKE.test(s.slice(0, cut.index))) { broke = s.slice(0, cut.index); fix ||= s.slice(cut.index + cut[0].length); continue; }
    if (!broke && BROKE.test(s) && !fix) { broke = s; continue; }
    if (broke && !fix && FIX.test(s)) { fix = s; continue; }
    if (broke && fix && RESULT.test(s) && !BROKE.test(s)) result = s;
  }
  return broke && fix && result ? [{ kind: "broke", text: end(cap(broke)) }, { kind: "fix", text: end(cap(fix)) }, { kind: "result", text: end(cap(result)) }] : [];
}

/** What an interviewer could ask, made from what the builder wrote and what was signed. Never a judgement, and never a fact that isn't on the page. */
export function worthAsking(title: string, words: string, signed: { title: string; by: string }[]): string[] {
  const q = (t: string) => `“${t.replace(/[.\s]+$/, "")}.”`, parts = inShort(words), of = (k: Part["kind"]) => parts.find((p) => p.kind === k)?.text;
  return [
    of("broke") ? `You wrote ${q(of("broke")!)} How did you find that out?` : `What was the first thing that broke on “${title}”, and how did you know?`,
    ...(of("fix") ? [`${q(of("fix")!)} What did you try or rule out before that?`] : []),
    signed[0] ? `${signed[0].by.split(",")[0]} signed “${signed[0].title}”. Which parts of that did you do yourself?` : "Who else saw it work, and what would they say?",
  ];
}
