import { Building2, FolderGit2 } from "lucide-react";
import Link from "next/link";
import { Mark } from "@/components/app/class-signoffs";
import { Row, Rows, SectionHead } from "@/components/app/workspace";
import { capstoneSummary, capstoneTeams, type CapstoneClass, type SponsorRow } from "@/lib/capstone-board";
import { shortDay as day, type BoardRow } from "@/lib/class-signoff-board";
import { dbFeatures } from "@/lib/db-features";
import { getViewer } from "@/lib/supabase/server";

// The capstone view on the school portal (lib/capstone-board.ts): one block per class, one row per team,
// with the plan the professor signed at the start, the result signed at the end, and its sponsor. The
// reads are the class page's own (class_signoff_board, class_sponsors), so the portal shows nothing the
// class page wouldn't: the class's members and the school's admins, only projects they may read.

const MAX_CLASSES = 12;

export async function CapstoneBoard({ classes }: { classes: CapstoneClass[] }) {
  const { classSignoffs, capstoneSponsors } = await dbFeatures();
  if (!classSignoffs) return null;
  const { supabase } = await getViewer();
  const shown = classes.slice(0, MAX_CLASSES);
  const blocks = await Promise.all(shown.map(async (c) => {
    const [b, s] = await Promise.all([
      supabase.rpc("class_signoff_board", { p_cid: c.id }),
      capstoneSponsors ? supabase.rpc("class_sponsors", { p_cid: c.id }) : Promise.resolve({ data: [], error: null }),
    ]);
    const board = b.error ? [] : ((b.data ?? []) as BoardRow[]);
    const sponsors = s.error ? [] : ((s.data ?? []) as SponsorRow[]);
    return { c, teams: capstoneTeams(board, sponsors) };
  }));

  if (!blocks.length) {
    return <p className="rounded-xl border border-dashed border-line-strong px-4 py-4 text-[13px] text-muted">No classes yet. When a professor starts a class and its teams add their projects, each team shows here with its plan, its result and its sponsor.</p>;
  }

  return (
    <div className="flex flex-col gap-8">
      {blocks.map(({ c, teams }) => (
        <section key={c.id} aria-labelledby={`capstone-${c.id}`}>
          <SectionHead id={`capstone-${c.id}`} title={`${c.course} · ${c.name.replace(/^[^·]+·\s*/, "")}`} count={teams.length || undefined}
            note={`${c.term} · ${capstoneSummary(teams)}`}
            action={<Link href={`/c/${c.id}`} className="text-[13px] text-muted hover:text-text">Open class</Link>} />
          {teams.length ? (
            <Rows label={`Teams in ${c.course}`}>
              {teams.map((t) => (
                <Row key={t.project_id} href={`/projects/${t.project_id}#class-signoffs`} leading={<FolderGit2 className="size-4 text-text-2" />} title={t.project}
                  meta={t.sponsors.length
                    ? <span className="inline-flex items-center gap-1"><Building2 className="size-3.5" aria-hidden="true" />{t.sponsors.join(", ")}{t.sponsorSigned > 0 && <span className="text-ok"> · signed {t.sponsorSigned}</span>}</span>
                    : <span className="text-faint">No sponsor</span>}
                  columns={<>
                    <Mark ok={t.plan_state === "signed"} wait={t.plan_state === "asked"} label={t.plan_state === "signed" ? `Plan ${day(t.plan_signed_at)}` : "Plan"} />
                    <Mark ok={t.results_signed > 0} wait={t.results_waiting > 0} label={t.results_signed > 0 ? `End ${day(t.result_signed_at)}` : t.results_waiting > 0 ? "End waiting" : "End"} />
                  </>} />
              ))}
            </Rows>
          ) : <p className="text-[13px] text-muted">No team projects in this class yet.</p>}
        </section>
      ))}
      {classes.length > MAX_CLASSES && <p className="text-[13px] text-muted">Showing {MAX_CLASSES} of {classes.length} classes. Every class is under Classes.</p>}
    </div>
  );
}
