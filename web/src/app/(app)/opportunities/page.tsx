import { Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { HeroBalance, PageHero, heroPill } from "@/components/app/page-hero";
import { Skeleton } from "@/components/app/page-ui";
import { copilotEnabled } from "@/lib/copilot";
import { myCareer } from "@/lib/career-load";
import { dbFeatures } from "@/lib/db-features";
import { env } from "@/lib/env";
import { goalTitle } from "@/lib/goals";
import { myOpportunities } from "@/lib/opportunities";
import { shown } from "@/lib/role-match";
import { getViewer } from "@/lib/supabase/server";
import { CareerEngine } from "./career-plan";
import { OpeningList } from "./opening-list";

// Opportunities: what companies need, against what you've had signed (lib/role-match.ts). It took Clubs'
// place in the menu; the people you build with are its Groups tab.
export const metadata: Metadata = { title: "Opportunities" };

export default function OpportunitiesPage() {
  return <div className="mx-auto max-w-3xl xl:max-w-4xl"><Suspense fallback={<div className="flex flex-col gap-6"><Skeleton className="h-72" /><Skeleton className="h-64" /></div>}><Opportunities /></Suspense></div>;
}

async function Opportunities() {
  const { supabase, user, profile } = await getViewer();
  if (!user) redirect("/login");
  const [o, torch, f, c] = await Promise.all([myOpportunities(), copilotEnabled(), dbFeatures(), myCareer()]);
  if (!o?.on) redirect("/communities");
  const { count: challenges } = f.challenges ? await supabase.from("challenges").select("id", { count: "exact", head: true }).eq("status", "open") : { count: 0 };
  const live = o.list.filter((x) => !x.role.my_state);
  const fit = live.filter((x) => shown(x.match) > 0).length;
  const talking = o.list.filter((x) => x.role.my_state === "talking").length;
  const sent = o.list.filter((x) => x.role.my_state && x.role.my_state !== "closed").length;
  if (c) {
    const shows = c.plan?.asks.filter((a) => a.results.length).length ?? 0, out = c.intros.filter((i) => i.state !== "draft");
    const opened = out.filter((i) => i.opens).length, wants = out.filter((i) => i.state === "yes").length;
    const t = c.goal ? goalTitle(c.goal) : "";
    return (
      <>
        <div data-tour="opportunities"><PageHero title={c.goal ? t.replace(/^(your|a) /, "Your ").replace(/^\w/, (x) => x.toUpperCase()) : "From your work to the people who need it"} sub={c.plan ? undefined : "Torch finds what teams ask for, shows what you can already prove, and helps you put it in front of them."}>
          <HeroBalance ariaLabel="Your opportunities" label={c.plan ? "Things teams ask for that your signed work shows" : "Signed results ready to show"} value={c.plan ? <>{shows}<span className="text-muted"> of {c.plan.asks.length}</span></> : o.facts.length}
            stats={[...(out.length ? [{ value: out.length, label: out.length === 1 ? "message sent" : "messages sent" }, { value: opened, label: "opened" }, ...(wants ? [{ value: wants, label: wants === 1 ? "wants to talk" : "want to talk", tone: "ok" as const }] : [])] : []), { value: live.length, label: `${live.length === 1 ? "opening" : "openings"} to answer on Brazework` }]}
            actions={<Link href="/communities" className={heroPill}><Users className="size-4" /> Your groups</Link>} />
        </PageHero></div>
        <div className="mt-6"><CareerEngine goal={c.goal} facts={c.facts} plan={c.plan} age={c.age} madeAt={c.madeAt} done={c.done} intros={c.intros} torch={torch} site={env.siteUrl} accountType={profile?.account_type} /></div>
        {(o.list.length > 0 || c.plan) && <h2 className="mt-12 text-[1.5rem] font-semibold tracking-[-0.025em]">Openings on Brazework</h2>}
        {(o.list.length > 0 || c.plan) && <OpeningList items={o.list} facts={o.facts} read={o.stale && torch} torch={torch} />}
      </>
    );
  }
  return (
    <>
      <div data-tour="opportunities"><PageHero title="Your work, next to what they ask for" sub="Torch reads your signed results next to every opening, shows which ones already prove what they ask for, and writes the note that goes with them.">
        <HeroBalance ariaLabel="Your opportunities" label={fit === 1 ? "Opening your signed work speaks to" : "Openings your signed work speaks to"} value={fit}
          stats={[{ value: live.length, label: `open ${live.length === 1 ? "role" : "roles"}` }, { value: o.facts.length, label: `signed ${o.facts.length === 1 ? "result" : "results"} to send`, tone: "ok" }, ...(sent ? [{ value: sent, label: "with a company" }] : []), ...(talking ? [{ value: talking, label: talking === 1 ? "wants to talk" : "want to talk", tone: "ok" as const }] : [])]}
          actions={<><Link href="/communities" className={heroPill}><Users className="size-4" /> Your groups</Link>{!!challenges && <Link href="/challenges" className={heroPill}>{challenges} open {challenges === 1 ? "challenge" : "challenges"}</Link>}</>} />
      </PageHero></div>
      <OpeningList items={o.list} facts={o.facts} read={o.stale && torch} torch={torch} />
    </>
  );
}
