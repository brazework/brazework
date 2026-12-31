import { githubRepo, kindOfFile, type FileKind } from "@/lib/project-file-types";
import { proofSource } from "@/lib/proof-source";

// Everything that went into a project, from the places it already lives: a linked repo, files on it, links in its updates, its
// numbers and its tools. Only what's really there: a group with nothing in it isn't shown. Pure (tests/made-with.test.ts).
export type MadeKind = "code" | "cad" | "data" | "pictures" | "papers" | "parts" | "tools";
export type MadeItem = { name: string; from: string; href?: string; file?: number };
export type Made = { kind: MadeKind; label: string; items: MadeItem[] };
const LABEL: Record<MadeKind, string> = { code: "Code", cad: "CAD and 3D parts", data: "Data", pictures: "Photos and video", papers: "Drawings and write-ups", parts: "The numbers", tools: "Tools" };
const FILE: Record<FileKind, MadeKind> = { image: "pictures", video: "pictures", model: "cad", cad: "cad", sheet: "data", code: "code", archive: "papers", pdf: "papers", doc: "papers", slides: "papers", text: "papers", page: "code", audio: "pictures" };
const LINK: Record<string, MadeKind> = { code: "code", cad: "cad", design: "cad", data: "data", video: "pictures", image: "pictures" };

export function madeWith(x: { repos: { full_name: string; html_url: string; events?: number }[]; files: { id: number; kind: "file" | "link"; name: string; url: string | null }[]; link: string; specs: { label: string; value: string }[]; tools: string[]; photos: number }): Made[] {
  const out = new Map<MadeKind, MadeItem[]>(), seen = new Set<string>();
  const put = (k: MadeKind, i: MadeItem) => { const key = (i.href ?? `${k}${i.file ?? i.name}`).replace(/\/$/, "").toLowerCase(); if (!seen.has(key)) { seen.add(key); out.set(k, [...(out.get(k) ?? []), i]); } };
  const link = (url: string, name = "") => {
    const s = proofSource(url), repo = githubRepo(url);
    if (s) put(LINK[s.kind] ?? "papers", { name: repo && !/\/(pull|issues|commit)/.test(url) ? repo : name && !/^https?:/.test(name) ? name : s.label, from: s.tool, href: url });
  };
  for (const r of x.repos) put("code", { name: r.full_name, from: r.events ? `GitHub, ${r.events} ${r.events === 1 ? "change" : "changes"} recorded` : "GitHub", href: r.html_url });
  if (x.link) link(x.link);
  for (const f of x.files) { if (f.kind === "link") { if (f.url) link(f.url, f.name); continue; } const k = kindOfFile(f.name); if (k) put(FILE[k], { name: f.name, from: k === "model" ? "Turns in 3D" : "Opens here", file: f.id }); }
  if (x.photos) put("pictures", { name: `${x.photos} ${x.photos === 1 ? "photo" : "photos"} in the updates`, from: "Below", href: "#log" });
  for (const s of x.specs) put("parts", { name: s.value, from: s.label });
  for (const t of x.tools) put("tools", { name: t, from: "" });
  return (["cad", "code", "data", "pictures", "papers", "parts", "tools"] as const).flatMap((kind) => (out.has(kind) ? [{ kind, label: LABEL[kind], items: out.get(kind)! }] : []));
}
