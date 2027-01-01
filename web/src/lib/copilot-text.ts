// Torch ends an answer with a line of follow-ups the member can tap: <<next: a | b | c>>.
// splitNext() takes it off the text (also mid-stream, so the marker never flashes on screen).

export function splitNext(raw: string): { text: string; next: string[] } {
  const at = raw.lastIndexOf("<<");
  if (at === -1) {
    // A lone "<" at the very end may be the start of the marker; hold it back until we know.
    return { text: raw.endsWith("<") ? raw.slice(0, -1).trimEnd() : raw, next: [] };
  }
  const close = raw.indexOf(">>", at);
  const inner = raw.slice(at + 2, close === -1 ? undefined : close);
  const m = /^\s*next\s*:\s*([\s\S]*)$/i.exec(inner);
  if (!m && close !== -1) return { text: raw, next: [] }; // some other "<<", not ours
  const next = close === -1 || !m ? [] : m[1].split("|").map((s) => s.replace(/\s+/g, " ").trim()).filter((s) => s.length > 1 && s.length <= 120).slice(0, 3);
  const text = (raw.slice(0, at) + (close === -1 ? "" : raw.slice(close + 2))).trimEnd();
  return { text, next };
}

// Links to things on Brazework in an answer, in order, without repeats (for the cards under it).
export function forgeLinks(text: string, max = 4): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\/(c|u|events|projects|post)\/([A-Za-z0-9-]{1,64})/g)) {
    const p = `/${m[1]}/${m[2]}`;
    if (!out.includes(p)) out.push(p);
    if (out.length === max) break;
  }
  return out;
}

// suggest_next's options (BRA-66), made safe for the <<next: …>> line and for buttons: one line each,
// none of the marker's own characters, 2 to 80 characters, no repeats, at most 3.
export function cleanNext(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const v of raw) {
    if (typeof v !== "string") continue;
    const s = v.replace(/[<>|]/g, " ").replace(/\s+/g, " ").trim();
    if (s.length < 2 || s.length > 80 || out.some((o) => o.toLowerCase() === s.toLowerCase())) continue;
    out.push(s);
    if (out.length === 3) break;
  }
  return out;
}

/** The line the page reads the follow-ups from (splitNext above). */
export const nextLine = (options: string[]) => `\n\n<<next: ${options.join(" | ")}>>`;

// Torch's light formatting (BRA-66): paragraphs, "-" or "1." lists, **bold**, and links to places on
// Brazework or to https pages. Nothing else is markup, so a stray symbol in an answer stays text.
// Pure, and safe on a half-streamed answer: an unclosed ** shows as plain text until it closes.
export type Inline = { t: "text"; v: string } | { t: "bold"; v: string } | { t: "link"; href: string; label: string; external: boolean };
export type Block = { t: "p"; lines: Inline[][] } | { t: "ul"; items: Inline[][] } | { t: "ol"; items: Inline[][]; start: number };

const PLACE_LABEL: Record<string, string> = { c: "Open club", events: "Open event", u: "Open profile", projects: "Open project", post: "Open post" };
const PLACE = String.raw`\/(?:c|events|u|projects|post)\/[A-Za-z0-9-]{1,64}`;
// [words](address), as Torch sometimes writes it. A link off Brazework always shows where it goes.
const NAMED = new RegExp(String.raw`^\[([^\]\n]{1,120})\]\((${PLACE}|https:\/\/[^\s<>()"']+)\)$`);
const TOKEN = /(\*\*[^*\n]+?\*\*|\[[^\]\n]{1,120}\]\((?:\/(?:c|events|u|projects|post)\/[A-Za-z0-9-]{1,64}|https:\/\/[^\s<>()"']+)\)|https:\/\/[^\s<>()"']+[^\s<>()"'.,;:!?]|(?<![\w/])\/(?:c|events|u|projects|post)\/[A-Za-z0-9-]{1,64})/g;

export function inlines(line: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of line.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ t: "text", v: line.slice(last, at) });
    const tok = m[0];
    if (tok.startsWith("**")) out.push({ t: "bold", v: tok.slice(2, -2) });
    else if (tok.startsWith("[")) {
      const [, words, href] = NAMED.exec(tok)!, external = href.startsWith("https://");
      out.push({ t: "link", href, label: external ? `${words} (${new URL(href).hostname.replace(/^www\./, "")})` : words, external });
    }
    else if (tok.startsWith("https://")) out.push({ t: "link", href: tok, label: tok.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, ""), external: true });
    else out.push({ t: "link", href: tok, label: PLACE_LABEL[tok.split("/")[1]] ?? tok, external: false });
    last = at + tok.length;
  }
  if (last < line.length) out.push({ t: "text", v: line.slice(last) });
  return out;
}

export function richBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  const LIST = /^\s*(?:[-•*]|\d{1,2}[.)])\s+/;
  for (const chunk of text.split(/\n{2,}/)) {
    const lines = chunk.split("\n").filter((l) => l.trim());
    lines.forEach((line, i) => {
      const bullet = /^\s*[-•*]\s+(.*)$/.exec(line);
      const numbered = /^\s*(\d{1,2})[.)]\s+(.*)$/.exec(line);
      const prev = blocks[blocks.length - 1];
      if (bullet) {
        if (prev?.t === "ul") prev.items.push(inlines(bullet[1]));
        else blocks.push({ t: "ul", items: [inlines(bullet[1])] });
      } else if (numbered) {
        if (prev?.t === "ol") prev.items.push(inlines(numbered[2]));
        else blocks.push({ t: "ol", items: [inlines(numbered[2])], start: Number(numbered[1]) });
      } else if (i > 0 && prev?.t === "p" && !LIST.test(lines[i - 1])) {
        // A line break inside a paragraph stays a line break.
        prev.lines.push(inlines(line));
      } else {
        blocks.push({ t: "p", lines: [inlines(line)] });
      }
    });
  }
  return blocks;
}
