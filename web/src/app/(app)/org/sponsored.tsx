import { Lock } from "lucide-react";
import Link from "next/link";
import { Panel } from "@/components/app/page-ui";
import { Kicker } from "@/components/ui";
import { timeAgo } from "@/lib/forge";

// The company's Sponsored list (supabase/sponsor-listings.sql, Linear BRA-108): each project it sponsors
// (private ones too) and each club it sponsors this term, with how far along each is.
export type Sponsorships = {
  projects: { id: string; title: string; private: boolean; public_ok: boolean; group: string | null; signed: number; waiting: number; last: string | null }[];
  clubs: { id: string; name: string; term: string; ends_on: string | null; projects: number; signed: number; events: number }[];
};

export function SponsoredSection({ s, orgName }: { s: Sponsorships; orgName: string }) {
  const total = s.projects.length + s.clubs.length;
  return (
    <section className="mt-8" aria-labelledby="sponsored-h">
      <Kicker><span id="sponsored-h">Sponsored · {total}</span></Kicker>
      <p className="mt-1 text-xs text-faint">The clubs and projects {orgName} sponsors. Private projects show here for your admins only, never to the public.</p>
      {!total && <p className="mt-3 text-sm text-muted">Nothing yet. When a class project names someone at your domain as its sponsor, or you sponsor a club, it appears here.</p>}
      {s.clubs.length > 0 && (
        <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {s.clubs.map((c) => (
            <li key={c.id}>
              <Link href={`/org/sponsored/club/${c.id}`} className="block rounded-2xl border border-line bg-surface px-4 py-3 text-sm transition hover:border-line-strong">
                <span className="flex items-center justify-between gap-3"><span className="truncate font-medium">{c.name}</span><span className="shrink-0 text-xs text-muted">Club · {c.term}</span></span>
                <span className="mt-1 block text-xs text-muted">{c.projects} project{c.projects === 1 ? "" : "s"} · {c.signed} signed result{c.signed === 1 ? "" : "s"} · {c.events} upcoming event{c.events === 1 ? "" : "s"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {s.projects.length > 0 && (
        <div className="mt-3 flex flex-col gap-2">
          {s.projects.map((p) => (
            <Panel key={p.id} className="p-0">
              <Link href={`/org/sponsored/project/${p.id}`} className="block px-4 py-3 text-sm transition hover:bg-hover">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate font-medium">{p.title}</span>
                  {p.private && <span className="inline-flex items-center gap-1 text-xs text-muted"><Lock className="size-3" aria-hidden /> Private{p.public_ok ? " · you agreed it can go public" : ""}</span>}
                </span>
                <span className="mt-1 block text-xs text-muted">
                  {p.group ? `${p.group} · ` : ""}{p.signed} signed · {p.waiting} waiting{p.last ? ` · active ${timeAgo(p.last)}` : ""}
                </span>
              </Link>
            </Panel>
          ))}
        </div>
      )}
    </section>
  );
}
