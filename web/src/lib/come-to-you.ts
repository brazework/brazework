import type { Ask, Fit } from "@/app/(app)/opportunities/found";
import { cache } from "react";
import { myOpportunities } from "@/lib/opportunities";
import { dbFeatures } from "@/lib/db-features";
import { byWords, type Reason } from "@/lib/matching";
import type { BrainFact } from "@/lib/record-brain";
import { getViewer, type createClient } from "@/lib/supabase/server";

/** The same for whoever is signed in, once a page. */
export const myCompanies = cache(async () => {
  const { supabase, user } = await getViewer(), o = user && (await myOpportunities().catch(() => null));
  return user ? loadCompanies(supabase, user.id, o?.facts ?? []) : null;
});

type DB = Awaited<ReturnType<typeof createClient>>;
type Open = { id: string; company: string; title: string; working_on: string; place: string; needs: string[] };

/** Companies asking to talk, what others are working on that this person's signed work fits, and whether they can be found.
 *  Openings draws it and Torch answers from it. Null until supabase/matches.sql has run. */
export async function loadCompanies(db: DB, uid: string, facts: Pick<BrainFact, "id" | "title" | "detail">[]): Promise<{ asks: Ask[]; fits: Fit[]; findable: boolean } | null> {
  if (!(await dbFeatures()).matches) return null;
  const [{ data: a }, { data: o }, { data: me }] = await Promise.all([db.rpc("my_match_asks"), db.rpc("open_needs"), db.from("match_settings").select("findable").eq("uid", uid).maybeSingle()]);
  const asks = (a ?? []) as Ask[], by = new Map(facts.map((f) => [f.id, f.title]));
  // Torch's own reading of this person against a need, when a company has had one done; the plain word match otherwise.
  const { data: read } = (await dbFeatures()).intros ? await db.rpc("my_fit_reasons") : { data: null };
  const known = new Map(((read ?? []) as { need_id: string; reasons: Reason[] }[]).map((r) => [r.need_id, r.reasons]));
  const fits = ((o ?? []) as Open[]).filter((n) => !asks.some((x) => x.title === n.title && x.company === n.company)).map((n): Fit => {
    const w = byWords(n.needs, facts), r = known.get(n.id)?.map((x): Reason => ({ ...x, result: x.result && by.has(x.result) ? x.result : null })) ?? w;
    return { id: n.id, company: n.company, title: n.title, working_on: n.working_on, place: n.place, shows: r.flatMap((x) => (x.result ? [{ need: x.need, id: x.result, title: by.get(x.result)! }] : [])), missing: r.filter((x) => !x.result).map((x) => x.need) };
  }).filter((n) => n.shows.length).sort((x, y) => y.shows.length - x.shows.length).slice(0, 4);
  return { asks, fits, findable: !!(me as { findable: boolean } | null)?.findable };
}
