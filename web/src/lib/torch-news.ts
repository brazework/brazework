import { myCompanies } from "@/lib/come-to-you";
import { dbFeatures } from "@/lib/db-features";
import { requestTime } from "@/lib/forge";
import { inOrder, introSays, type Intro } from "@/lib/intros";
import { picturesOfResults } from "@/lib/pictures";
import { getViewer } from "@/lib/supabase/server";

/** Who Torch has spoken to for you, then companies whose work yours already shows. What stands behind each is on Opportunities. */
export type News = { id: string; kind: "intro" | "match"; title: string; says: string; pic: string | null; href: string };
export async function torchNews(): Promise<News[]> {
  const { supabase, user } = await getViewer(), f = await dbFeatures();
  if (!user || !f.matches) return [];
  const [c, { data }] = await Promise.all([myCompanies().catch(() => null), f.intros ? supabase.rpc("my_intros") : Promise.resolve({ data: [] })]);
  const live = inOrder((data ?? []) as Intro[], requestTime()).filter((x) => x.i.side === "person" && x.move !== "done").slice(0, 2);
  const fits = (c?.fits ?? []).filter((x) => !live.some((l) => l.i.title === x.title && l.i.company === x.company)).slice(0, 3 - live.length);
  const pics = await picturesOfResults(supabase, [...live.map((l) => l.i.results[0]?.id), ...fits.map((x) => x.shows[0]?.id)]);
  const pic = (id?: string) => (id && pics[id]?.[0]?.src) || null;
  return [
    ...live.map((l): News => ({ id: l.i.id, kind: "intro", title: l.i.company, says: introSays(l.i, l.move), pic: pic(l.i.results[0]?.id), href: ["answer", "wait_answer"].includes(l.move) || !l.i.conversation_id ? "/opportunities#asked" : `/messages/${l.i.conversation_id}` })),
    ...fits.map((x): News => ({ id: x.id, kind: "match", title: `${x.company} needs ${x.title.replace(/^./, (s) => s.toLowerCase())}`, says: `“${x.shows[0].title}” shows it`, pic: pic(x.shows[0].id), href: "/opportunities" })),
  ];
}
