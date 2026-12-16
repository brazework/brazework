import type { Metadata } from "next";
import { Search } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, PageHeader, Skeleton } from "@/components/app/page-ui";
import { Avatar, Button, inputCls } from "@/components/ui";
import { ClaimCard, type AnyClaim } from "@/components/work/claim-card";
import { getViewer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Find engineers" };

// Find engineers (Linear BRA-150), for verified companies: people who turned on open-to-work, by a
// signed skill, the domain their signers wrote from, their stage and how much is signed. Never anyone
// whose current employer is this company (supabase/engineer-record.sql employer_search). No scores and
// no ranking beyond the count of signed claims: the claims speak for themselves.
type Person = { id: string; name: string; headline: string; stage: string | null; signed: number; domains: string[]; skills: string[];
  claims: AnyClaim[] };

export default function SearchPage({ searchParams }: PageProps<"/employers/search">) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Find engineers" subtitle="Every claim here was signed by someone who saw the work, from a work or school address. Only people open to work are listed, and never your own employees." />
      <Suspense fallback={<Skeleton className="mt-6 h-96" />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Results({ searchParams }: { searchParams: PageProps<"/employers/search">["searchParams"] }) {
  const sp = await searchParams;
  const { user, supabase } = await getViewer();
  if (!user) redirect("/login?next=/employers/search");
  const skill = one(sp.skill).slice(0, 60), domain = one(sp.domain).slice(0, 80), stage = one(sp.stage), min = Math.max(1, Math.min(20, Number(one(sp.min)) || 1));
  const { data, error } = await supabase.rpc("employer_search", { p_skill: skill, p_domain: domain, p_stage: stage, p_min_signed: min });
  if (error) {
    return <div className="mt-6"><EmptyState icon={<Search className="size-5" />} title="Search is for verified companies" body="Verify your company with your work email, and you can search engineers whose work is signed." action={<Button href="/org">Verify your company</Button>} /></div>;
  }
  const people = (data ?? []) as Person[];
  return (
    <>
      <form className="panel-raised mt-6 grid gap-3 rounded-xl p-4 sm:grid-cols-[1.4fr_1.2fr_1fr_auto_auto]" action="/employers/search">
        <input className={inputCls} name="skill" defaultValue={skill} placeholder="Skill or outcome: FEA, thermal, latency" aria-label="Skill" />
        <input className={inputCls} name="domain" defaultValue={domain} placeholder="Signed at: company.com" aria-label="Signer's domain" />
        <select className={inputCls} name="stage" defaultValue={stage} aria-label="Stage">
          <option value="">Any stage</option><option value="student">Students</option><option value="intern">Interns</option><option value="engineer">Engineers</option>
        </select>
        <select className={inputCls} name="min" defaultValue={String(min)} aria-label="Signed claims">
          <option value="1">1+ signed</option><option value="3">3+ signed</option><option value="5">5+ signed</option>
        </select>
        <Button type="submit">Search</Button>
      </form>
      <p className="mt-4 text-sm text-muted">{people.length} {people.length === 1 ? "engineer" : "engineers"}</p>
      <div className="mt-3 flex flex-col gap-4">
        {people.map((p) => {
          const [first, ...rest] = p.name.split(" ");
          return (
            <article key={p.id} className="panel-raised rounded-xl p-5">
              <div className="flex items-center gap-3">
                <Avatar first={first ?? ""} last={rest.join(" ")} size={40} />
                <div className="min-w-0">
                  <p className="font-medium text-text">{p.name}</p>
                  <p className="truncate text-sm text-muted">{p.headline || ({ student: "Student engineer", intern: "Intern" } as Record<string, string>)[p.stage ?? ""] || "Engineer"}</p>
                </div>
                <div className="ml-auto text-right text-xs text-muted">
                  <p className="font-medium text-text">{p.signed} signed</p>
                  {p.domains.length > 0 && <p>by @{p.domains.join(", @")}</p>}
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-3">
                {p.claims.slice(0, 3).map((c) => <ClaimCard key={c.id} c={c} compact />)}
              </div>
              <div className="mt-4 flex gap-2"><Button size="md" href={`/messages?to=${p.id}`}>Message</Button></div>
            </article>
          );
        })}
        {people.length === 0 && <EmptyState icon={<Search className="size-5" />} title="No one matches yet" body="Try a broader skill, or fewer signed claims." />}
      </div>
    </>
  );
}
