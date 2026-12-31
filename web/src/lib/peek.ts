import { extOf, kindOfFile } from "@/lib/project-file-types";

// What each kind of thing someone made looks like on a card. Pure (tests/peek.test.ts); drawn by components/work/peek.tsx.
export type PeekKind = "image" | "video" | "audio" | "model" | "pdf" | "page" | "drawing" | "table" | "notebook" | "code" | "paper" | "none";

export function peekKind(name: string): PeekKind {
  const k = kindOfFile(name), ext = extOf(name);
  if (k === "image" && ext !== "heic") return "image";
  if (ext === "svg") return "drawing";
  if (ext === "ipynb") return "notebook";
  if (ext === "csv") return "table";
  if (k === "video" || k === "audio" || k === "model" || k === "pdf" || k === "page" || k === "code") return k;
  return k === "text" ? "paper" : "none";
}
const WORDS: Record<string, string> = { docx: "Word document", doc: "Word document", xlsx: "Excel sheet", xls: "Excel sheet", pptx: "Slides", ppt: "Slides", step: "STEP part", stp: "STEP part", sldprt: "SolidWorks part", sldasm: "SolidWorks assembly", f3d: "Fusion part", kicad_pcb: "KiCad board", kicad_sch: "KiCad schematic", dxf: "Drawing", dwg: "Drawing", gbr: "Gerber file", zip: "ZIP file", ipynb: "Notebook", csv: "Data", html: "Page", htm: "Page", svg: "Drawing", pdf: "PDF", md: "Notes", txt: "Notes", py: "Python", ino: "Arduino code", m: "MATLAB code", ts: "TypeScript", tsx: "React code", jsx: "React code", js: "JavaScript", cpp: "C++", c: "C code", rs: "Rust", go: "Go", sql: "SQL", r: "R code", tex: "LaTeX" };
/** What to call it, in plain words. */
export const fileWords = (name: string) => WORDS[extOf(name)] ?? ({ audio: "Recording", video: "Video", image: "Picture", model: "3D part", code: "Code", text: "Notes" } as Record<string, string>)[kindOfFile(name) ?? ""] ?? "File";

/** A CSV's first row and the rest. Quoted cells may hold commas and line breaks. */
export function readCsv(text: string, most = 5000): { head: string[]; rows: string[][] } {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length && rows.length <= most; i++) {
    const c = text[i];
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; } else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === "," || c === ";" || c === "\t") { row.push(cell.trim()); cell = ""; }
    else if (c === "\n") { row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); }
  return { head: rows[0] ?? [], rows: rows.slice(1) };
}
export type Curve = { x: string; y: string; points: [number, number][]; peak: [number, number] };
/** The curve in a table: its first column that only goes up, against the column that changes the most. Null when there isn't one. */
export function curveOf({ head, rows }: { head: string[]; rows: string[][] }): Curve | null {
  if (rows.length < 5) return null;
  const col = (i: number) => rows.map((r) => (r[i] === "" || r[i] === undefined ? NaN : Number(r[i])));
  const cols = head.map((_, i) => col(i)), good = cols.map((c) => c.filter(Number.isFinite).length > rows.length * 0.9);
  const x = cols.findIndex((c, i) => good[i] && c.every((v, n) => n === 0 || !Number.isFinite(v) || !Number.isFinite(c[n - 1]) || v >= c[n - 1]) && c[c.length - 1] > c[0]);
  if (x < 0) return null;
  const spread = (c: number[]) => { const f = c.filter(Number.isFinite), hi = Math.max(...f), lo = Math.min(...f); return (hi - lo) / (Math.abs(hi) + Math.abs(lo) || 1); };
  const y = cols.map((_, i) => i).filter((i) => i !== x && good[i]).sort((a, b) => spread(cols[b]) - spread(cols[a]))[0];
  if (y === undefined || !spread(cols[y])) return null;
  const all = rows.map((_, i) => [cols[x][i], cols[y][i]] as [number, number]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  const peak = all.reduce((p, q) => (q[1] > p[1] ? q : p)), step = Math.max(1, Math.floor(all.length / 240));
  return { x: head[x], y: head[y], points: all.filter((p, i) => i % step === 0 || p === peak || i === all.length - 1), peak };
}
/** What a notebook shows first: its opening words, its first real code, and the first picture or printed answer it made. */
export function readNotebook(text: string): { words: string; code: string; picture: string; printed: string } {
  const out = { words: "", code: "", picture: "", printed: "" };
  type Cell = { cell_type?: string; source?: string | string[]; outputs?: { text?: string | string[]; data?: Record<string, string | string[]> }[] };
  const s = (v: unknown) => (Array.isArray(v) ? v.join("") : typeof v === "string" ? v : "");
  let cells: Cell[] = [];
  try { cells = (JSON.parse(text) as { cells?: Cell[] }).cells ?? []; } catch { return out; }
  for (const c of Array.isArray(cells) ? cells : []) {
    if (c.cell_type === "markdown") out.words ||= s(c.source).replace(/^#+\s*/gm, "").trim().slice(0, 300);
    if (c.cell_type !== "code") continue;
    if (!/^\s*(import|from|%)/.test(s(c.source)) || !out.code) out.code = out.code && !/^\s*(import|from|%)/.test(out.code) ? out.code : s(c.source).slice(0, 1200);
    for (const o of c.outputs ?? []) {
      const png = s(o.data?.["image/png"]).replace(/\s/g, "");
      if (!out.picture && /^[A-Za-z0-9+/=]+$/.test(png)) out.picture = `data:image/png;base64,${png}`;
      out.printed ||= (s(o.text) || s(o.data?.["text/plain"])).trim().slice(0, 400);
    }
  }
  return out;
}
/** Someone's page, sealed: it can draw and run inside its own frame, and can't load, send or open anything. The frame is also
 *  sandboxed with no access to this site (components/work/peek.tsx). */
export const sealedPage = (html: string) => `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; form-action 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width">${html.replace(/<!doctype[^>]*>/i, "")}`;
/** Whether a page has anything to see before its script runs. */
export const showsStill = (html: string) => {
  let t = html, was = "";
  while (t !== was) { was = t; t = t.replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, "").replace(/<[^>]+>/g, ""); }
  return t.replace(/\s+/g, " ").trim().length > 40;
};

/** A long or structured paste is a thing of its own, not a sentence: what file it becomes, or null to leave it as words. */
export function pasted(text: string): { name: string; ai?: true } | null {
  const t = text.trim();
  if (/^<!doctype html|^<html[\s>]/i.test(t)) return { name: "page.html" };
  if (/^<svg[\s>]/i.test(t)) return { name: "drawing.svg" };
  const turns = (t.match(/^(you said|chatgpt said|claude|human|assistant|user|gemini|prompt|response)\s*:?\s*$/gim) ?? []).length + (t.match(/^(human|assistant|user|claude|chatgpt|you)\s*:\s+\S/gim) ?? []).length;
  if (turns >= 2 && t.length > 200) return { name: "AI chat.md", ai: true };
  if (/^\s*[[{]/.test(t) && t.length > 120) { try { const j = JSON.parse(t) as { cells?: unknown }; return { name: Array.isArray(j?.cells) ? "notebook.ipynb" : "data.json" }; } catch { /* not JSON */ } }
  const lines = t.split("\n");
  if (lines.length >= 5) {
    const n = lines.slice(0, 20).map((l) => l.split(/[,\t]/).length);
    if (n[0] > 1 && n.every((x) => x === n[0]) && /\d/.test(lines[1])) return { name: "data.csv" };
    const code = lines.filter((l) => /[;{}]\s*$|^\s*(def |class |import |from .+ import|#include|const |let |var |function |return\b|if ?\(|for ?\(|void |int |export |public )/.test(l)).length;
    if (code / lines.length > 0.25) return { name: /^\s*(def |import \w+$|from .+ import)/m.test(t) ? "code.py" : /void setup\s*\(/.test(t) ? "sketch.ino" : /#include/.test(t) ? "code.cpp" : /from ["']react["']|<\/?[A-Z]\w*/.test(t) ? "app.tsx" : "code.js" };
  }
  return t.length > 1500 ? { name: "notes.md" } : null;
}
/** The line that says a thing was made with AI and which part was theirs. It's part of what they wrote, so it's there wherever the work is. */
export const aiLine = (mine: string) => `Made with AI. My part: ${mine.replace(/\s+/g, " ").trim().replace(/[.\s]*$/, "")}.`;
