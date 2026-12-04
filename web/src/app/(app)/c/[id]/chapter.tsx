import { Landmark } from "lucide-react";
import { dbFeatures } from "@/lib/db-features";
import { getViewer } from "@/lib/supabase/server";

// A chapter is a club with a national parent (BRA-18; supabase/chapters.sql). Loaded on its own so
// clubs work the same before chapters.sql has run.
async function networkOf(cid: string) {
  if (!(await dbFeatures()).chapters) return null;
  const { supabase } = await getViewer();
  const { data } = await supabase.from("communities").select("network_id").eq("id", cid).maybeSingle();
  const nid = (data as { network_id: string | null } | null)?.network_id;
  if (!nid) return null;
  const { data: org } = await supabase.from("organizations").select("name").eq("id", nid).maybeSingle();
  return (org as { name: string } | null) ?? null;
}

// "Chapter of NSBE National", under the club's name. A label, not a link: the national page
// (/n/<slug>) is off the navigation until a national organization buys (BRA-18).
export async function ChapterLine({ cid }: { cid: string }) {
  const net = await networkOf(cid);
  if (!net) return null;
  return (
    <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-text-2">
      <Landmark className="size-3.5" /> Chapter of {net.name}
    </span>
  );
}
