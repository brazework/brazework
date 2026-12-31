import { createAdminClient } from "@/lib/supabase/admin";
import { streamableKind } from "@/lib/file-view";
import { signedUrls } from "@/lib/signed-urls";
import { storedType } from "@/lib/project-file-types";

// Streams one stored file to the page for viewing (the routes under /api/project-files and
// /api/post-files). The caller has already asked the database whether this member may see it
// (`access`). Outside the people allowed the original, only what the page itself fetches is served:
// a tab opened on the address is refused, so the browser's own PDF viewer (with its download button)
// never shows. Never cached, never as something a browser would run. Videos answer range requests so
// they can play and seek.
const MAX_BYTES = 60 * 1024 * 1024;

export async function streamStoredFile(req: Request, { bucket, path, name, size, access }: { bucket: string; path: string; name: string; size: number | null; access: "view" | "download" }): Promise<Response> {
  const kind = streamableKind(name);
  if (!kind) return new Response("This file can't be previewed.", { status: 415 });
  const dest = req.headers.get("sec-fetch-dest");
  const embedded = kind === "image" ? dest === "image" || dest === "empty" : kind === "video" ? dest === "video" || dest === "audio" || dest === "empty" : dest === "empty";
  if (access !== "download" && dest && !embedded) return new Response("Open this file on its post.", { status: 403 });
  if (kind !== "video" && (size ?? 0) > MAX_BYTES) return new Response("This file is too big to preview.", { status: 413 });

  const admin = createAdminClient();
  if (!admin) return new Response("Previews aren't available right now.", { status: 503 });
  if (kind === "video") return streamParts(req, (await signedUrls(admin, bucket, [path])).get(path) ?? null, name);
  const { data: blob, error } = await admin.storage.from(bucket).download(path);
  if (error || !blob) return new Response("That file couldn't be opened.", { status: 502 });

  const type = kind === "pdf" ? "application/pdf" : kind === "text" ? "text/plain; charset=utf-8" : kind === "image" ? blob.type || "application/octet-stream" : "application/octet-stream";
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(name.replace(/[\r\n"]/g, ""))}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "sandbox; default-src 'none'",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Accept-Ranges": "none",
  };
  return new Response(blob.stream(), { headers: { ...headers, "Content-Length": String(blob.size) } });
}

// A video or a recording, a part at a time: the browser asks for the bytes it's about to play, and only those are read from
// Storage. (Reading a 200 MB phone video whole for each part made it slow to start, or never start.) The link stays on the server,
// and is reused between parts (lib/signed-urls.ts).
async function streamParts(req: Request, url: string | null, name: string): Promise<Response> {
  const range = /^bytes=\d*-\d*$/.exec(req.headers.get("range") ?? "")?.[0];
  const from = url ? await fetch(url, { headers: range ? { range } : {}, cache: "no-store", signal: req.signal }).catch(() => null) : null;
  if (from?.status === 416) return new Response(null, { status: 416, headers: { "Content-Range": from.headers.get("content-range") ?? "bytes */*" } });
  if (!from?.ok || !from.body) return new Response("That file couldn't be opened.", { status: from?.status === 404 || !url ? 404 : 502 });
  const headers = new Headers({
    // Chrome won't start a file called "quicktime", though it plays what an iPhone puts in one: the same video as an MP4.
    "Content-Type": storedType(name).replace("video/quicktime", "video/mp4"),
    "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(name.replace(/[\r\n"]/g, ""))}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "sandbox; default-src 'none'",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Accept-Ranges": "bytes",
  });
  for (const h of ["content-range", "content-length"]) { const v = from.headers.get(h); if (v) headers.set(h, v); }
  return new Response(from.body, { status: from.status, headers });
}
