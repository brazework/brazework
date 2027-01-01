import { readLink, readPicture } from "@/lib/link-fetch";
import { getViewer } from "@/lib/supabase/server";

// The picture a saved link's page gives for itself, for its card. Only for a link this member can already see, so this can't be
// used to fetch any address; the fetch itself goes through lib/link-fetch.ts (public addresses only).
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id), none = () => new Response(null, { status: 404, headers: { "Cache-Control": "private, max-age=3600" } });
  if (!Number.isSafeInteger(id) || id <= 0) return none();
  const { supabase, user } = await getViewer();
  if (!user) return new Response("Log in first.", { status: 401 });
  const { data } = await supabase.from("project_files").select("url").eq("id", id).eq("kind", "link").maybeSingle();
  const url = (data as { url: string | null } | null)?.url;
  const page = url ? (await readLink(url)).page : undefined, pic = url && page?.image ? await readPicture(url, page.image) : null;
  if (!pic) return none();
  return new Response(new Uint8Array(pic.bytes), { headers: { "Content-Type": pic.type, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox; default-src 'none'", "Cross-Origin-Resource-Policy": "same-origin" } });
}
