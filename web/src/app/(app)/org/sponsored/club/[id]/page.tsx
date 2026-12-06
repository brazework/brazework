import type { Metadata } from "next";
import { CalendarDays, Lock } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader, Panel } from "@/components/app/page-ui";
import { Kicker } from "@/components/ui";
import { getViewer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sponsored club", robots: { index: false, follow: false } };

// A club the company sponsors this term (sponsor-listings.sql, Linear BRA-108): about it, its projects
// (private ones too, by title and progress) and its upcoming events. Never its member list.
type SponsoredClub = {
  id: string; name: string; about: string; members: number; term: string | null;
  projects: { id: string; title: string; private: boolean; signed: number }[];
  events: { title: string; starts_at: string }[];
};

export default async function SponsoredClubPage({ params }: PageProps<"/org/sponsored/club/[id]">) {
  const { id } = await params;
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login");
  const { data, error } = await supabase.rpc("sponsored_club", { p_club: id });
  if (error || !data) notFound();
  const c = data as SponsoredClub;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={{ href: "/org", label: "Your organization" }} title={c.name} subtitle={`You sponsor this club${c.term ? ` · ${c.term}` : ""} · ${c.members} member${c.members === 1 ? "" : "s"}`} actions={<Link href={`/c/${c.id}`} className="inline-flex h-10 items-center rounded-lg border border-line px-4 text-sm transition hover:bg-hover">Club page</Link>} />
      {c.about && <p className="mt-4 text-[15px] leading-relaxed text-text-2">{c.about}</p>}

      <section className="mt-8" aria-labelledby="cp-h">
        <Kicker><span id="cp-h">Projects · {c.projects.length}</span></Kicker>
        <ul className="mt-3 flex flex-col gap-2">
          {c.projects.map((p) => (
            <li key={p.id}>
              <Panel className="p-0">
                <Link href={`/org/sponsored/project/${p.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition hover:bg-hover">
                  <span className="flex min-w-0 items-center gap-2"><span className="truncate font-medium">{p.title}</span>{p.private && <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted"><Lock className="size-3" aria-hidden /> Private</span>}</span>
                  <span className="shrink-0 text-xs text-muted">{p.signed} signed</span>
                </Link>
              </Panel>
            </li>
          ))}
          {!c.projects.length && <li className="text-sm text-muted">No projects yet.</li>}
        </ul>
      </section>

      <section className="mt-8" aria-labelledby="ce-h">
        <Kicker><span id="ce-h">Upcoming events · {c.events.length}</span></Kicker>
        <ul className="mt-3 flex flex-col gap-2">
          {c.events.map((e, i) => (
            <li key={i} className="flex items-center gap-2 text-sm"><CalendarDays className="size-4 text-muted" aria-hidden /> <span className="font-medium">{e.title}</span> <span className="text-muted">· {new Date(e.starts_at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</span></li>
          ))}
          {!c.events.length && <li className="text-sm text-muted">No upcoming events.</li>}
        </ul>
      </section>
    </div>
  );
}
