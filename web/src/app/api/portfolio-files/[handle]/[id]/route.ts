import { streamStoredFile } from "@/lib/file-stream";
import { createClient } from "@/lib/supabase/server";

// A picture, video or 3D part on a public portfolio (supabase/portfolio.sql), for anyone with its address. The database
// says yes only to files the owner added themselves, on public projects they lead with, while the address is on.
export async function GET(req: Request, { params }: { params: Promise<{ handle: string; id: string }> }) {
  const { handle, id: raw } = await params, id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0 || !/^[a-z0-9-]{3,40}$/.test(handle)) return new Response("Not found.", { status: 404 });
  const { data, error } = await (await createClient()).rpc("portfolio_file", { p_handle: handle, p_id: id });
  const file = data as { name: string; path: string | null; size: number | null } | null;
  if (error || !file?.path) return new Response("Not found.", { status: 404 });
  return streamStoredFile(req, { bucket: "project-files", path: file.path, name: file.name, size: file.size, access: "view" });
}
