import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { myCompanies } from "@/lib/come-to-you";
import { myOpportunities } from "@/lib/opportunities";
import { getViewer } from "@/lib/supabase/server";
import { requestTime } from "@/lib/forge";

const KIND: Record<string, string> = { job: "Job", internship: "Internship", contract: "Contract", project: "Project" };

// What companies are asking for, in among the posts and plainly marked: an opening with what it needs and which of your
// signed results answer it, and a problem a company put up for anyone to work on. Open right now, or not here.
export async function openingCards(): Promise<React.ReactNode[]> {
  const { supabase, user } = await getViewer();
  if (!user) return [];
  const [o, come, { data }] = await Promise.all([
    myOpportunities().catch(() => null), myCompanies(),
    supabase.from("challenges").select("id, title, brief, prize, deadline, organizations(name)").eq("status", "open").gt("deadline", new Date(requestTime()).toISOString()).order("deadline").limit(2),
  ]);
  const facts = new Map((o?.facts ?? []).map((f) => [f.id, f.title]));
  // Companies whose work yours fits, once you've asked to be found (matches.sql). Before that step has run, listed roles.
  const roles = come ? come.fits.slice(0, 2).map((n) => (
    <article key={n.id} className="sc oc" aria-label={`${n.company} is working on ${n.title}`}>
      <p className="oc-tag"><b>Fits your signed work</b> {[n.company, n.place].filter(Boolean).join(", ")}</p>
      <h3><Link prefetch={false} href="/opportunities#asked">{n.title}</Link></h3>
      <p className="oc-brief">{n.working_on}</p>
      <ul>{n.shows.slice(0, 2).map((x) => <li key={x.need} data-has=""><span aria-hidden="true"><Check /></span><span><b>{x.need}</b><em>Shown by “{x.title}”</em></span></li>)}</ul>
      <Link prefetch={false} href="/opportunities#asked" className="pc-see">They can see you. Read more <ArrowRight aria-hidden="true" /></Link>
    </article>
  )) : (o?.list ?? []).filter((x) => !x.role.my_state).slice(0, 2).map(({ role, match }) => (
    <article key={role.id} className="sc oc" aria-label={`Opening: ${role.title} at ${role.org_name}`}>
      <p className="oc-tag"><b>{KIND[role.kind] ?? "Opening"}</b> {[role.org_name, role.place].filter(Boolean).join(", ")}</p>
      <h3><Link prefetch={false} href={`/opportunities#role-${role.id}`}>{role.title}</Link></h3>
      <ul>{match.needs.slice(0, 4).map((n) => { const has = n.results.map((r) => facts.get(r)).find(Boolean); return <li key={n.need} data-has={has ? "" : undefined}><span aria-hidden="true">{has && <Check />}</span><span><b>{n.need}</b>{has ? <em>Your “{has}” shows it</em> : null}</span></li>; })}</ul>
      <Link prefetch={false} href={`/opportunities#role-${role.id}`} className="pc-see">See the opening <ArrowRight aria-hidden="true" /></Link>
    </article>
  ));
  type C = { id: string; title: string; brief: string; prize: string; deadline: string; organizations: { name: string } | { name: string }[] | null };
  const problems = ((data ?? []) as unknown as C[]).map((c) => {
    const org = Array.isArray(c.organizations) ? c.organizations[0] : c.organizations;
    return (
      <article key={c.id} className="sc oc" aria-label={`A problem from ${org?.name ?? "a company"}`}>
        <p className="oc-tag"><b>{c.prize ? "Challenge" : "Practice problem"}</b> {org?.name}</p>
        <h3><Link prefetch={false} href={`/challenges/${c.id}`}>{c.title}</Link></h3>
        <p className="oc-brief">{c.brief}</p>
        <Link prefetch={false} href={`/challenges/${c.id}`} className="pc-see">Work on it <ArrowRight aria-hidden="true" /></Link>
      </article>
    );
  });
  return roles.flatMap((r, i) => (problems[i] ? [r, problems[i]] : [r])).concat(problems.slice(roles.length));
}
