// Reading a course exported from Canvas, Blackboard, Moodle or D2L as IMS Common Cartridge (.imscc),
// for Brazework Courses' import (phase C). The cartridge's manifest lists its modules (organization
// items) and resources; this turns them into Brazework modules with pages, links, assignments and
// discussion topics. Quizzes (QTI) and files are counted, not imported: a professor rebuilds quizzes
// with the quiz editor (or Torch), and re-uploads files. Pure: it takes the zip's files and an XML
// parser, so the browser runs it with DOMParser and tests can run it with any parser.

export type CartridgeItem =
  | { kind: "page"; title: string; body: string }
  | { kind: "link"; title: string; url: string }
  | { kind: "assignment"; title: string; instructions: string; points: number | null; due_at: string | null }
  | { kind: "discussion"; title: string; body: string };
export type CartridgeModule = { title: string; items: CartridgeItem[] };
export type Cartridge = { title: string; modules: CartridgeModule[]; skipped: { quizzes: number; files: number; other: number } };

type Xml = { querySelector(s: string): XmlEl | null; querySelectorAll(s: string): ArrayLike<XmlEl> };
type XmlEl = Xml & { getAttribute(n: string): string | null; textContent: string | null; children: ArrayLike<XmlEl>; tagName: string };

const text = (bytes: Uint8Array | undefined) => (bytes ? new TextDecoder().decode(bytes) : "");
const clean = (s: string | null | undefined, max: number) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const local = (el: XmlEl) => el.tagName.replace(/^.*:/, "").toLowerCase();
const kids = (el: XmlEl, name: string) => Array.from(el.children).filter((c) => local(c) === name);
const kid = (el: XmlEl, name: string) => kids(el, name)[0] ?? null;

/** HTML to plain paragraphs (block elements become blank lines), for a page's body. */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr|section|article|blockquote|pre)>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** The course in a cartridge. files: every path in the zip and its bytes; parse: an XML parser. */
export function readCartridge(files: Record<string, Uint8Array>, parse: (xml: string) => Xml): Cartridge {
  const manifestText = text(files["imsmanifest.xml"]);
  if (!manifestText) throw new Error("This isn't a Common Cartridge: there's no imsmanifest.xml. Export the course from Canvas or Blackboard as a .imscc file.");
  const m = parse(manifestText);
  const resources = new Map<string, XmlEl>();
  for (const r of Array.from(m.querySelectorAll("resource"))) { const id = r.getAttribute("identifier"); if (id) resources.set(id, r); }
  const skipped = { quizzes: 0, files: 0, other: 0 };
  const hrefOf = (r: XmlEl) => r.getAttribute("href") || kid(r, "file")?.getAttribute("href") || "";
  const read = (path: string) => text(files[path] ?? files[decodeURIComponent(path)]);

  const item = (ref: string, title: string): CartridgeItem | null => {
    const r = resources.get(ref);
    if (!r) return null;
    const type = (r.getAttribute("type") ?? "").toLowerCase();
    const href = hrefOf(r);
    if (type.includes("imsqti") || type.includes("assessment")) { skipped.quizzes++; return null; }
    if (type.startsWith("imswl")) {
      const x = parse(read(href));
      const url = x.querySelector("url")?.getAttribute("href") ?? "";
      return /^https?:\/\//i.test(url) ? { kind: "link", title: clean(x.querySelector("title")?.textContent || title, 160) || "Link", url: url.slice(0, 500) } : null;
    }
    if (type.startsWith("imsdt")) {
      const x = parse(read(href));
      return { kind: "discussion", title: clean(x.querySelector("title")?.textContent || title, 160) || "Discussion", body: htmlToText(x.querySelector("text")?.textContent ?? "").slice(0, 10000) || "Discuss." };
    }
    if (type.includes("assignment") || type.includes("learning-application-resource")) {
      // Canvas: <folder>/assignment_settings.xml beside the instructions' HTML; CC 1.3: assignment.xml.
      const folder = href.includes("/") ? href.slice(0, href.lastIndexOf("/") + 1) : "";
      const settingsPath = Object.keys(files).find((p) => p.startsWith(folder) && /assignment_settings\.xml$|assignment\.xml$/i.test(p));
      const s = settingsPath ? parse(read(settingsPath)) : null;
      const pts = s?.querySelector("points_possible")?.textContent ?? s?.querySelector("gradable")?.getAttribute("points_possible") ?? null;
      const due = s?.querySelector("due_at")?.textContent ?? null;
      const html = /\.html?$/i.test(href) ? read(href) : s?.querySelector("text")?.textContent ?? "";
      return {
        kind: "assignment",
        title: clean(s?.querySelector("title")?.textContent || title, 160) || "Assignment",
        instructions: htmlToText(html).slice(0, 20000),
        points: pts != null && Number.isFinite(Number(pts)) ? Math.max(0, Math.min(10000, Number(pts))) : null,
        due_at: due && !Number.isNaN(Date.parse(due)) ? new Date(due).toISOString() : null,
      };
    }
    if (type === "webcontent") {
      if (/\.html?$/i.test(href)) return { kind: "page", title: clean(title, 160) || "Page", body: htmlToText(read(href)).slice(0, 20000) || clean(title, 160) };
      skipped.files++;
      return null;
    }
    skipped.other++;
    return null;
  };

  const org = m.querySelector("organization");
  const root = org ? kid(org, "item") ?? org : null;
  const modules: CartridgeModule[] = [];
  const loose: CartridgeItem[] = [];
  for (const top of root ? kids(root, "item") : []) {
    const title = clean(kid(top, "title")?.textContent, 120);
    const children = kids(top, "item");
    if (children.length) {
      const items: CartridgeItem[] = [];
      const walk = (el: XmlEl) => {
        for (const c of kids(el, "item")) {
          const ref = c.getAttribute("identifierref");
          if (ref) { const it = item(ref, clean(kid(c, "title")?.textContent, 160)); if (it) items.push(it); }
          walk(c);
        }
      };
      walk(top);
      modules.push({ title: title || `Module ${modules.length + 1}`, items });
    } else {
      const ref = top.getAttribute("identifierref");
      const it = ref ? item(ref, title) : null;
      if (it) loose.push(it);
    }
  }
  if (loose.length) modules.push({ title: "From the course", items: loose });
  const title = clean(m.querySelector("metadata title string")?.textContent ?? m.querySelector("title")?.textContent, 120);
  return { title, modules: modules.slice(0, 60).map((x) => ({ ...x, items: x.items.slice(0, 100) })), skipped };
}
