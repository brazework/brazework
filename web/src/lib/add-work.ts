// One box adds anything (app/(app)/projects/add-box.tsx). What it's about and which project it goes on is worked out from the
// person's own words, with no AI, so adding by hand is just as quick and always free. They see the guess and can change it
// before anything is saved. Pure (tests/add-work.test.ts).
const SKIP = new Set("a an and the that this with for our my your on in of to it its is was i we from at by up out new made make built build project update today then got did does".split(" "));
const words = (s: string) => new Set((s.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).filter((w) => !SKIP.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, "")));

/** Links written in the words, and the words without them. */
export function linksIn(text: string): { links: string[]; rest: string } {
  const links = (text.match(/\bhttps?:\/\/[^\s<>"]+/gi) ?? []).map((l) => l.replace(/[).,;]+$/, ""));
  return { links: [...new Set(links)].slice(0, 5), rest: links.reduce((s, l) => s.replace(l, ""), text).replace(/[ \t]+/g, " ").trim() };
}
/** The project these words are about, or none. It has to share a word that matters, and beat the next one. */
export function guessProject<P extends { id: string; title: string }>(text: string, projects: P[]): P | null {
  const said = words(text);
  if (!said.size) return null;
  const by = projects.map((p) => ({ p, n: [...words(p.title)].filter((w) => said.has(w)).length })).sort((a, b) => b.n - a.n);
  return by[0]?.n && by[0].n > (by[1]?.n ?? 0) ? by[0].p : null;
}
/** Whether the words tell of something that happened and could be signed: a number, or that it held, ran or passed. */
export const soundsLikeResult = (text: string) => /\b(held|holds|passed|survived|landed|lasted|reached|works|worked|ran (for|\d)|no (slip|leaks?|cracks?))\b/i.test(text) || (/\d/.test(text) && /\b(kg|kn|n|nm|mm|hz|v|w|%|hours?|minutes?|seconds?|drops|passes|runs|km)\b/i.test(text));
/** A new project's name: the first thing they said, or the file's own name when they said nothing. */
export function nameFrom(text: string, files: string[]): string {
  const first = text.trim().split(/\n|(?<=[.!?])\s/)[0]?.replace(/[.\s]+$/, "") ?? "";
  if (first.length >= 3) return first.length <= 90 ? first : `${first.slice(0, 88).replace(/\s+\S*$/, "")}...`;
  const file = (files[0] ?? "").replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  return /^(img|dsc|image|photo|screenshot|pasted)?\s*[\d\s.:]*$/i.test(file) || /^(img|dsc|screenshot|pasted)\b/i.test(file) || file.length < 3 ? "" : file[0].toUpperCase() + file.slice(1);
}
/** What they said, without the part that became the title: only when the title was a whole line or sentence of its own. */
export function restAfter(name: string, text: string): string {
  const t = text.trim();
  if (!name || !t.startsWith(name)) return t;
  const after = t.slice(name.length);
  return /^\s*(\n|[.!?](\s|$))/.test(after) ? after.replace(/^[\s.!?]+/, "").trim() || t : t;
}
/** The first result in someone's own words, to ask who saw it: "It held 40 N·m for two hours". Their words, never ours. */
export function resultIn(text: string): string {
  for (const said of text.split(/\n|(?<=[.!?])\s/)) {
    if (!/\d/.test(said) || !soundsLikeResult(said)) continue;
    const part = said.split(/;\s*|,?\s+(?:and|so|but|then)\s+(?=(?:it|they|we|i|the|that)\b)/i).find((x) => /\d/.test(x) && soundsLikeResult(x)) ?? said, line = part.trim().replace(/[.\s]+$/, "");
    if (line.length >= 8 && line.length <= 110) return line[0].toUpperCase() + line.slice(1);
  }
  return "";
}
