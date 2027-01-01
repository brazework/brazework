"use client";
import { uploadAttachments } from "@/lib/attach-upload";
import { kindOfFile, maxBytesFor } from "@/lib/project-file-types";

/** Files someone picked or dropped, split into what a project takes and what it doesn't. */
export function sortFiles(list: Iterable<File> | null): { ok: File[]; no: string[] } {
  const all = [...(list ?? [])];
  const fits = (f: File) => !!kindOfFile(f.name) && f.size > 0 && f.size <= maxBytesFor(f.name);
  return { ok: all.filter(fits), no: all.filter((f) => !fits(f)).map((f) => f.name) };
}
const text = (b: Uint8Array) => new TextDecoder("latin1").decode(b);
const IMAGE = /^(\x89PNG|\xff\xd8\xff|GIF8|RIFF[\s\S]{4}WEBP|BM|[\s\S]{4}ftyp)/;
/** Whether a file is what its name says, from its first bytes. A kind not listed here is let through. */
async function sound(f: File): Promise<boolean> {
  const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
  if (!["stl", "obj", "glb", "gltf", "3mf", "png", "jpg", "jpeg", "gif", "webp", "pdf"].includes(ext)) return true;
  const head = new Uint8Array(await f.slice(0, 4096).arrayBuffer()), t = text(head);
  if (ext === "stl") {
    const n = head.length >= 84 ? new DataView(head.buffer).getUint32(80, true) : 0;
    return (n > 0 && 84 + n * 50 <= f.size) || (/^\s*solid\b/i.test(t) && /\bfacet\b/i.test(t));
  }
  if (ext === "obj") return /^\s*v\s+-?[\d.]/m.test(t) || f.size > 4096;
  if (ext === "glb") return t.startsWith("glTF");
  if (ext === "gltf") return t.trimStart().startsWith("{");
  if (ext === "3mf") return t.startsWith("PK");
  if (ext === "pdf") return t.includes("%PDF");
  return IMAGE.test(t);
}
/** sortFiles, and a look inside: a damaged file, or one that isn't what its name says, never gets as far as their work. */
export async function checkFiles(list: Iterable<File> | null): Promise<{ ok: File[]; no: string[] }> {
  const { ok, no } = sortFiles(list);
  const fine = await Promise.all(ok.map((f) => sound(f).catch(() => false)));
  return { ok: ok.filter((_, i) => fine[i]), no: [...no, ...ok.filter((_, i) => !fine[i]).map((f) => f.name)] };
}
export const notAdded = (no: string[]) => `Couldn't open ${no.join(", ")}. It may be damaged, too large, or a kind we don't take.`;

export const sendFiles = (projectId: string, files: File[], onStep: (s: string) => void) =>
  uploadAttachments({ projectId, links: [], onStep, files: files.map((file) => ({ key: crypto.randomUUID(), file, name: file.name })) });
