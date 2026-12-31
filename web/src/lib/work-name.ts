// What a piece of work is called when all we have is how they told it: the thing itself, from their first sentence, in
// their own words. The rest of what they said is kept as its summary. Pure (tests/work-name.test.ts).
const MAX = 80;
const MADE = /^(so\s+)?i(\s+have|['\u2019]ve)?\s+(just\s+|recently\s+|finally\s+)?(made|built|designed|created|wrote|developed|printed|3d printed|machined|welded|coded)\s+(a|an|the|my|some)\s+/i;

export function workName(said: string): string {
  const said1 = said.replace(/\s+/g, " ").trim();
  // "ok so this is messy sorry. grabbed a…": what comes before the work isn't its name.
  const rest = said1.replace(/^(?:(?:ok(?:ay)?|so|um+|hey|hi|sorry|well|yeah|lol|just)\b[\s,]*)+[^.!?\n]{0,40}\b(?:messy|sorry|dump(?:ing)?|this|quick|rough|random)\b[^.!?]{0,20}[.!?]+\s*/i, "");
  const all = (rest.length > 8 ? rest : said1).replace(MADE, "");
  if (!all) return "";
  // To the end of the sentence, or to where they start explaining it.
  const first = all.split(/(?<=[^\d\s])[.!?;](?=\s|$)|,?\s+(?:to see|because|so that|which|but|after|when|while|until)\s|,\s+(?:and|so|then)\s/i)[0].trim() || all;
  const cut = first.length <= MAX ? first : first.slice(0, MAX).replace(/\s+\S*$/, "").replace(/\s+(a|an|the|my|for|of|on|in|to|and|with|from)$/i, "");
  const t = cut.replace(/[\s.,;:!?-]+$/, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}
