import { streamStoredFile } from "@/lib/file-stream";
import { createClient } from "@/lib/supabase/server";

// The photo on a card (supabase/work-cards.sql), for anyone with its link while it's on. The database says which one file.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{32}$/.test(id)) return new Response("Not found.", { status: 404 });
  const { data, error } = await (await createClient()).rpc("card_file", { p_id: id });
  const file = data as { name: string; path: string | null; size: number | null } | null;
  if (error || !file?.path) return new Response("Not found.", { status: 404 });
  return streamStoredFile(req, { bucket: "project-files", path: file.path, name: file.name, size: file.size, access: "view" });
}
