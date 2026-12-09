import { BadgeCheck, FolderGit2 } from "lucide-react";
import { Row, Rows, SectionHead } from "@/components/app/workspace";
import { dbFeatures } from "@/lib/db-features";
import { getViewer } from "@/lib/supabase/server";
import { shortDay as day, signoffCounts, signoffLine, type BoardRow } from "@/lib/class-signoff-board";

// "Signed at the start and the end" on a class (supabase/class-signoffs.sql, Linear BRA-9): for each
// class project the reader can read, the professor's signature on the team's plan and on the result,
// with who signed and when. A project the reader can't read isn't listed (the database decides).

export function Mark({ ok, label, wait }: { ok: boolean; label: string; wait?: boolean }) {
  return (
    <span className={ok ? "inline-flex items-center gap-1 text-ok" : wait ? "inline-flex items-center gap-1 text-text-2" : "inline-flex items-center gap-1 text-faint"}>
      {ok ? <BadgeCheck className="size-3.5" aria-hidden="true" /> : <span aria-hidden="true" className={wait ? "block size-3 rounded-full border-2 border-dashed border-wait" : "block size-3 rounded-full border border-line-strong"} />}
      {label}
    </span>
  );
}

export async function ClassSignoffBoard({ cid }: { cid: string }) {
  if (!(await dbFeatures()).classSignoffs) return null;
  const { supabase } = await getViewer();
  const { data, error } = await supabase.rpc("class_signoff_board", { p_cid: cid });
  const rows = error ? [] : ((data ?? []) as BoardRow[]);
  if (!rows.length) return null;
  const { plans, ends } = signoffCounts(rows);
  return (
    <section id="signoffs" aria-labelledby="signoffs-h" className="scroll-mt-24">
      <SectionHead id="signoffs-h" title="Signed at the start and the end" count={rows.length}
        note={`${plans} plan${plans === 1 ? "" : "s"} signed · ${ends} signed at the end · helps as evidence for ABET`} />
      <Rows label="Class projects, signed at the start and the end">
        {rows.map((r) => (
          <Row key={r.project_id} href={`/projects/${r.project_id}#class-signoffs`} leading={<FolderGit2 className="size-4 text-text-2" />} title={r.project}
            meta={signoffLine(r)}
            columns={<>
              <Mark ok={r.plan_state === "signed"} wait={r.plan_state === "asked"} label={r.plan_state === "signed" ? `Plan ${day(r.plan_signed_at)}` : "Plan"} />
              <Mark ok={r.results_signed > 0} wait={r.results_waiting > 0} label={r.results_signed > 0 ? `End ${day(r.result_signed_at)}` : "End"} />
            </>} />
        ))}
      </Rows>
    </section>
  );
}
