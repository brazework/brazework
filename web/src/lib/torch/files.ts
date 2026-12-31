import { inflateSync } from "node:zlib";
import type Anthropic from "@anthropic-ai/sdk";

// What Torch can look inside (Linear BRA-161): photos and PDFs, sent to Claude as they are. A file's own
// first bytes say what it is, never its name or what the browser claimed, because one file that isn't
// what it says makes the whole request fail. Everything here is pure, so it can be tested.

const MB = 1024 * 1024;
export const LIMITS = { photo: 7 * MB, pdf: 10 * MB, pages: 40, total: 18 * MB }; // Claude takes 10 MB a photo once encoded

type Photo = "image/png" | "image/jpeg" | "image/webp" | "image/gif";
export type Opened = { id: string; name: string; type: Photo | "application/pdf"; bytes: Buffer };

/** The name the person gave it, without the random part that keeps paths apart. */
export const fileName = (path: string | null | undefined) => (path ?? "").split("/").pop()?.replace(/^[0-9a-f-]{36}-/, "") ?? "";

/** Whether it's worth trying, before it's been opened: what the sharing screen promises. */
export const looksReadable = (name: string, mime: string | null | undefined, bytes: number | null | undefined) => {
  const size = bytes ?? 0;
  if (/^image\/(png|jpeg|webp|gif)$/.test(mime ?? "")) return size <= LIMITS.photo;
  return (mime === "application/pdf" || /\.pdf$/i.test(name)) && size <= LIMITS.pdf;
};

export function typeOf(b: Buffer): Opened["type"] | null {
  if (b.length < 12) return null;
  if (b.readUInt32BE(0) === 0x89504e47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.toString("latin1", 0, 4) === "GIF8") return "image/gif";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  if (b.toString("latin1", 0, 5) === "%PDF-") return "application/pdf";
  return null;
}

/** How many pages a PDF has, or 0 when it can't be told (then it isn't sent: a long one costs real money).
 *  Newer PDFs keep their page list in compressed blocks, so those are opened too. */
export function pdfPages(b: Buffer): number {
  const s = b.toString("latin1");
  if (/\/Encrypt\b/.test(s)) return 0;
  const count = (t: string) => (t.match(/\/Type\s*\/Page(?![A-Za-z])/g) ?? []).length;
  let n = count(s);
  for (const m of s.matchAll(/\/ObjStm\b[^]{0,400}?stream\r?\n/g)) {
    const from = m.index + m[0].length, to = s.indexOf("endstream", from);
    if (to < 0) continue;
    try { n += count(inflateSync(b.subarray(from, to), { maxOutputLength: 8 * MB }).toString("latin1")); } catch { /* not a block we can open */ }
  }
  return n;
}

/** The files worth sending, within the limits, and the names of the ones that aren't. */
export function pickFiles(files: { id: string; name: string; bytes: Buffer | null }[]): { open: Opened[]; missed: string[] } {
  const open: Opened[] = [], missed: string[] = [];
  let total = 0;
  for (const f of files) {
    const type = f.bytes && typeOf(f.bytes);
    const pages = type === "application/pdf" ? pdfPages(f.bytes!) : 1;
    const ok = f.bytes && type && pages > 0 && pages <= LIMITS.pages
      && f.bytes.length <= (type === "application/pdf" ? LIMITS.pdf : LIMITS.photo) && total + f.bytes.length <= LIMITS.total;
    if (!ok) { missed.push(f.name); continue; }
    total += f.bytes!.length;
    open.push({ id: f.id, name: f.name, type, bytes: f.bytes! });
  }
  return { open, missed };
}

/** The message for Claude: each file with its id in front, then what they wrote. */
export function withFiles(open: Opened[], text: string): Anthropic.ContentBlockParam[] {
  return [
    ...open.flatMap((f): Anthropic.ContentBlockParam[] => [
      { type: "text", text: `Shared file, artifact id "${f.id}", named "${f.name.replace(/["<>\n]/g, "")}":` },
      f.type === "application/pdf"
        ? { type: "document", source: { type: "base64", media_type: f.type, data: f.bytes.toString("base64") } }
        : { type: "image", source: { type: "base64", media_type: f.type, data: f.bytes.toString("base64") } },
    ]),
    { type: "text", text },
  ];
}
