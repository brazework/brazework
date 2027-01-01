import { decode } from "@/lib/proof-check";

// Reading a page a member pastes (a website, a pull request, a doc, a video), so Torch can fill in the
// card from it. This half is pure and shared with the browser (tests/link-read.test.ts): finding the link
// in what they typed, where to ask for it, and turning the page into plain words. The request itself, and
// the rules on which addresses may be asked, are in lib/link-fetch.ts.

/** What the page under the box shows about something Torch read: never more than was really read. */
export type Glance = {
  kind: "page" | "github" | "doc" | "video" | "file" | "photo";
  /** Where it is, in a few characters: "example.com", "GitHub". Empty for a photo. */
  host: string;
  url?: string;
  title: string;
  /** How much was read: "640 words", "README and 3 releases". */
  read: string;
  /** Why it couldn't be read. Set only when it couldn't. */
  closed?: string;
};

const LINK = /\bhttps?:\/\/[^\s<>"']+/i;
// A bare address typed on its own ("mysite.dev/arm"): a dot, a real-looking ending, no spaces.
const BARE = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?$/i;

/** The first link in what they typed, as https, or "". A lone "mysite.dev/arm" counts; a word in a sentence doesn't. */
export function linkIn(text: string): string {
  const t = text.trim();
  const found = LINK.exec(t)?.[0].replace(/[.,;:!?)\]]+$/, "") ?? (BARE.test(t) ? `https://${t}` : "");
  if (!found) return "";
  try {
    const u = new URL(found);
    if (u.protocol === "http:") u.protocol = "https:";
    return u.protocol === "https:" && u.hostname.includes(".") ? u.toString() : "";
  } catch { return ""; }
}

/** Every link in what they typed, bare addresses in a sentence included. Torch may open these and no others. */
export const linksIn = (text: string) => [...new Set(text.split(/[\s<>"'()]+/).map((w) => linkIn(w.replace(/[.,;:!?]+$/, ""))).filter(Boolean))];

/** Nothing but a link: there are no words of theirs to search for or go by. */
export const onlyLink = (text: string) => !!linkIn(text) && !/\s/.test(text.trim());

export const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };

/** Where to ask for the words of a page that only draws itself in a browser. The link itself is unchanged. */
export function wordsUrl(url: string): { ask: string; kind: Glance["kind"]; oembed?: true } {
  const u = new URL(url);
  const host = hostOf(url).replace(/^m\./, "");
  const doc = host === "docs.google.com" ? /^\/(document|presentation|spreadsheets)\/d\/([\w-]{10,})/.exec(u.pathname) : null;
  if (doc) return { kind: "doc", ask: `https://docs.google.com/${doc[1]}/d/${doc[2]}/${doc[1] === "document" ? "export?format=txt" : doc[1] === "presentation" ? "export/txt" : "export?format=csv"}` };
  const q = encodeURIComponent(url);
  if (host === "youtube.com" || host === "youtu.be") return { kind: "video", oembed: true, ask: `https://www.youtube.com/oembed?format=json&url=${q}` };
  if (host === "vimeo.com") return { kind: "video", oembed: true, ask: `https://vimeo.com/api/oembed.json?url=${q}` };
  if (host === "loom.com") return { kind: "video", oembed: true, ask: `https://www.loom.com/v1/oembed?url=${q}` };
  return { kind: host === "github.com" ? "github" : "page", ask: url };
}

const SKIP = new Set(["script", "style", "noscript", "svg", "template", "iframe", "nav", "footer", "select", "button"]);
const BLOCK = new Set(["p", "div", "section", "article", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "br", "tr", "table", "main", "header", "blockquote", "pre", "figure", "figcaption", "dt", "dd"]);

export type PageWords = { title: string; description: string; author: string; published: string; text: string; /** The picture the page gives for itself. */ image: string };

/**
 * A page as plain words. One left-to-right scan that never copies a "<", so nothing on the page comes
 * through as markup (the same reason as connectors/github.ts stripHtml).
 */
export function pageWords(html: string, max = 5000): PageWords {
  const metas: Record<string, string> = {};
  let title = "", out = "", skip = "", inTitle = false;
  for (let i = 0; i < html.length && out.length < max * 3; ) {
    if (html.startsWith("<!--", i)) { const e = html.indexOf("-->", i + 4); i = e < 0 ? html.length : e + 3; continue; }
    if (html[i] !== "<") {
      const e = html.indexOf("<", i);
      const words = html.slice(i, e < 0 ? html.length : e);
      if (inTitle) title += words;
      else if (!skip) out += words.replace(/\s+/g, " ");
      i = e < 0 ? html.length : e;
      continue;
    }
    const e = html.indexOf(">", i + 1);
    if (e < 0) break;
    const tag = html.slice(i + 1, e);
    i = e + 1;
    const name = /^\/?([a-z][a-z0-9]*)/i.exec(tag)?.[1].toLowerCase() ?? "";
    const closing = tag.startsWith("/");
    if (skip) { if (closing && name === skip) skip = ""; continue; }
    if (name === "title") { inTitle = !closing && !title; continue; }
    if (name === "meta") {
      const at = (k: string) => new RegExp(`(?:^|\\s)${k}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag);
      const key = at("property") ?? at("name"), value = at("content");
      if (key && value) metas[(key[1] ?? key[2]).toLowerCase()] ??= (value[1] ?? value[2] ?? "");
      continue;
    }
    if (SKIP.has(name) && !closing && !tag.endsWith("/")) { skip = name; continue; }
    if (BLOCK.has(name)) out += "\n";
  }
  const tidy = (s: string, n: number) => decode(s).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
  const text = decode(out).replace(/[<>]/g, "").replace(/[ \t\u00A0]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{2,}/g, "\n").trim().slice(0, max);
  return {
    title: tidy(metas["og:title"] || title || metas["twitter:title"] || "", 160),
    description: tidy(metas["og:description"] || metas.description || "", 300),
    author: tidy(metas.author || metas["article:author"] || "", 80),
    published: /^\d{4}-\d{2}-\d{2}/.exec(metas["article:published_time"] ?? metas.date ?? "")?.[0] ?? "",
    image: decode(metas["og:image:secure_url"] || metas["og:image"] || metas["twitter:image"] || "").trim().slice(0, 1000),
    text,
  };
}

export const wordCount = (s: string) => (s.match(/\S+/g) ?? []).length;
export const howMuch = (s: string) => { const n = wordCount(s); return `${n.toLocaleString("en-US")} word${n === 1 ? "" : "s"}`; };
