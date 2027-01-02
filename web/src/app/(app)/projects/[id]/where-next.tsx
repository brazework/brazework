import { Flame } from "@/components/light/flame";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { loadGoal } from "@/lib/goal-load";
import { closesIn, picks, whatYouHave, whoYouAre, whyThis } from "@/lib/outside";
import { myOutside } from "@/lib/outside-load";
import { loadRecordFacts } from "@/lib/record-facts";
import { getViewer } from "@/lib/supabase/server";

// Once someone has signed a result here, the project shows where that result can take its owner: two openings it backs, read
// from this project's signed results only. Nothing fits, nothing shows; the page never pads it out.
export async function WhereNext({ signed, now }: { /** This project's signed milestone ids. */ signed: string[]; now: number }) {
  const { supabase, user, profile } = await getViewer();
  if (!user) return null;
  const [facts, goal] = await Promise.all([loadRecordFacts(supabase, user.id), loadGoal(supabase, user.id)]);
  const { open, ways, lineup } = await myOutside(supabase, user.id, goal, facts, { type: profile?.account_type, field: profile?.field ?? "" });
  const have = whatYouHave(facts.filter((x) => signed.includes(x.id)), []), today = new Date(now).toISOString().slice(0, 10);
  const fits = picks([...ways, ...open], lineup, have, undefined, 9, { mine: whoYouAre(null, "", have), goal: goal?.kind ?? null }).map((o) => ({ o, why: whyThis(o, have) })).filter((x) => x.why.signed).slice(0, 2);
  if (!fits.length) return null;
  return (
    <section aria-labelledby="where-next" className="wn on-dark">
      <Flame size={120} dark className="wn-flame" />
      <header><h2 id="where-next">Where this can take you</h2><Link href="/opportunities">All opportunities</Link></header>
      <ul>{fits.map(({ o, why }) => <li key={o.ref}><Link href={`/opportunities?pick=${encodeURIComponent(o.ref)}`}><span><b>{o.title}</b>{o.company}</span><em>{closesIn(o.closes, today)}</em><p>{why.text}</p><ArrowRight aria-hidden="true" /></Link></li>)}</ul>
    </section>
  );
}
