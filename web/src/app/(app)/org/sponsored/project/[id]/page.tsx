import type { Metadata } from "next";
import { BadgeCheck, Clock, Lock } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader, Panel } from "@/components/app/page-ui";
import { Kicker } from "@/components/ui";
import { SponsoredChip } from "@/components/sponsors/sponsored-chip";
import { getViewer } from "@/lib/supabase/server";
import { PublicOk } from "../../public-ok";

export const metadata: Metadata = { title: "Sponsored project", robots: { index: false, follow: false } };

// One project the company sponsors (sponsor-listings.sql, Linear BRA-108), private or not: what it is,
// who's building it and its milestones. Never a milestone its student keeps private.
type SponsoredProject = {
  id: string; title: string; summary: string; status: string; private: boolean; group: string | null; group_id: string | null;
  direct: boolean; public_ok: boolean; company: string | null; team: string[];
  milestones: { title: string; status: "pending" | "verified"; achieved_on: string | null; signed_by: string | null; signed_at: string | null }[];
};

export default async function SponsoredProjectPage({ params }: PageProps<"/org/sponsored/project/[id]">) {
  const { id } = await params;
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login");
  const { data, error } = await supabase.rpc("sponsored_project", { p_project: id });
  if (error || !data) notFound();
  const p = data as SponsoredProject;
  const date = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "");

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={{ href: "/org", label: "Your organization" }} title={p.title} subtitle={<span className="flex flex-wrap items-center gap-2">{p.company && <SponsoredChip company={p.company} />}{p.private && <span className="inline-flex items-center gap-1 text-sm text-muted"><Lock className="size-3.5" aria-hidden /> Private: your admins and the team see it</span>}</span>} />
      {p.summary && <p className="mt-4 text-[15px] leading-relaxed text-text-2">{p.summary}</p>}
      <p className="mt-2 text-sm text-muted">{p.group ? `${p.group} · ` : ""}{p.team.length ? `Built by ${p.team.join(", ")}` : ""}</p>
      {!p.private && <p className="mt-3 text-sm"><Link href={`/projects/${p.id}`} className="font-medium underline underline-offset-4">Open the project page</Link></p>}

      {p.private && p.direct && (
        <Panel className="mt-6 p-5">
          <Kicker>Going public</Kicker>
          <PublicOk projectId={p.id} initial={p.public_ok} />
        </Panel>
      )}

      <section className="mt-8" aria-labelledby="ms-h">
        <Kicker><span id="ms-h">Milestones · {p.milestones.length}</span></Kicker>
        <ul className="mt-3 flex flex-col gap-2">
          {p.milestones.map((m, i) => (
            <li key={i}>
              <Panel className="flex items-start gap-3 p-4 text-sm">
                {m.status === "verified" ? <BadgeCheck className="mt-0.5 size-4 shrink-0 text-ok" aria-label="Signed" /> : <Clock className="mt-0.5 size-4 shrink-0 text-wait" aria-label="Waiting" />}
                <div className="min-w-0">
                  <p className="font-medium">{m.title}</p>
                  <p className="mt-0.5 text-xs text-muted">{m.status === "verified" ? `Signed${m.signed_by ? ` by ${m.signed_by}` : ""}${m.signed_at ? ` · ${date(m.signed_at)}` : ""}` : `Waiting for a signature${m.achieved_on ? ` · ${date(m.achieved_on)}` : ""}`}</p>
                </div>
              </Panel>
            </li>
          ))}
          {!p.milestones.length && <li className="text-sm text-muted">No milestones logged yet.</li>}
        </ul>
      </section>
    </div>
  );
}
