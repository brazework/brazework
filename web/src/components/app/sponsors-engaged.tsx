import { BadgeCheck, Building2 } from "lucide-react";
import Link from "next/link";
import { Row, Rows, SectionHead } from "@/components/app/workspace";
import { dbFeatures } from "@/lib/db-features";
import { groupSponsors, sponsorNote, type ClassSponsorRow } from "@/lib/sponsors-engaged";
import { getViewer } from "@/lib/supabase/server";

// "Sponsors engaged": which companies sponsor capstone projects, as counts (supabase/capstone-sponsors.sql,
// Linear BRA-32). A class shows each company with the projects the reader may see; the school's admins
// see each company with its classes, projects and signed results. Never a sponsor's email or the work.

function Signed({ n }: { n: number }) {
  return <span className={n ? "inline-flex items-center gap-1 text-ok" : "inline-flex items-center gap-1 text-faint"}><BadgeCheck className="size-3.5" aria-hidden="true" />{n}<span className="sr-only"> signed by the sponsor</span></span>;
}

export async function ClassSponsors({ cid }: { cid: string }) {
  if (!(await dbFeatures()).capstoneSponsors) return null;
  const { supabase } = await getViewer();
  const { data, error } = await supabase.rpc("class_sponsors", { p_cid: cid });
  const groups = error ? [] : groupSponsors((data ?? []) as ClassSponsorRow[]);
  if (!groups.length) return null;
  return (
    <section id="sponsors" aria-labelledby="sponsors-h" className="scroll-mt-24">
      <SectionHead id="sponsors-h" title="Sponsors engaged" count={groups.length} note={sponsorNote(groups)} />
      <Rows label="Sponsors engaged">
        {groups.map((g) => (
          <Row key={g.company} leading={<Building2 className="size-4 text-text-2" />} title={g.company}
            meta={g.named.length
              ? <>{g.named.map((p, i) => <span key={p.id}>{i > 0 && ", "}<Link href={`/projects/${p.id}`} className="hover:underline">{p.title}</Link></span>)}{g.projects > g.named.length && `, ${g.projects - g.named.length} more`}</>
              : `${g.projects} project${g.projects === 1 ? "" : "s"}`}
            columns={<Signed n={g.signed} />} />
        ))}
      </Rows>
    </section>
  );
}

type SchoolRow = { company: string; classes: number; projects: number; signed: number };

export async function SchoolSponsors({ domain }: { domain: string }) {
  if (!(await dbFeatures()).capstoneSponsors) return null;
  const { supabase } = await getViewer();
  const { data, error } = await supabase.rpc("school_sponsors", { p_domain: domain });
  const rows = error ? [] : ((data ?? []) as SchoolRow[]);
  return (
    <section id="sponsors" aria-labelledby="sponsors-h" className="scroll-mt-24">
      <SectionHead id="sponsors-h" title="Sponsors engaged" count={rows.length || undefined} note={rows.length ? sponsorNote(rows) : "Companies sponsoring capstone projects in your classes"} />
      {rows.length ? (
        <Rows label="Sponsors engaged">
          {rows.map((r) => (
            <Row key={r.company} leading={<Building2 className="size-4 text-text-2" />} title={r.company}
              meta={`${r.projects} project${r.projects === 1 ? "" : "s"} in ${r.classes} class${r.classes === 1 ? "" : "es"}`}
              columns={<Signed n={r.signed} />} />
          ))}
        </Rows>
      ) : (
        <p className="rounded-xl border border-dashed border-line-strong px-4 py-4 text-[max(12px,0.8125rem)] text-muted">No sponsors yet. A class project&apos;s team or its professor names the sponsor on the project; the company follows the team by email and signs off results. Only the company&apos;s name and these counts show here.</p>
      )}
    </section>
  );
}
