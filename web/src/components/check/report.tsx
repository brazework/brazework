import { AlertTriangle, Check, CircleCheck, CircleHelp, CircleX, GitCommitHorizontal, MessageSquareText, ShieldCheck, UserCheck } from "lucide-react";
import { cn } from "@/lib/forge";
import { CHECKED, RESULT_COPY, accountLine, answersLine, authorshipLine, share, type CheckResult, type WorkCheckReport } from "@/lib/work-check-report";

// A work check's report (Linear BRA-130): the result and three plain reasons first, so a recruiter can
// stop there, then the evidence under it in the order they'd ask: is the work theirs, who saw it, can
// they explain it, anything off. The sample on /companies/sample uses it now; the real report at
// /org/checks/<id> does too (BRA-133), with each answer marked as matching the code or thin. Colours keep their meaning: --ok green, --wait yellow, --danger red.

const TONE: Record<CheckResult, { text: string; ring: string; Icon: typeof CircleCheck }> = {
  green: { text: "text-ok", ring: "border-ok/40 bg-ok/[0.06]", Icon: CircleCheck },
  yellow: { text: "text-wait", ring: "border-wait/40 bg-wait/[0.07]", Icon: CircleHelp },
  red: { text: "text-danger", ring: "border-danger/40 bg-danger/[0.06]", Icon: CircleX },
};

const COUNT = ["no", "one", "two", "three", "four", "five"];

function Section({ icon: Icon, title, children }: { icon: typeof Check; title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line px-5 py-5 sm:px-7">
      <h3 className="flex items-center gap-2 text-sm font-semibold tracking-tight"><Icon className="size-4 text-muted" aria-hidden="true" />{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function WorkCheckReportView({ report: r, sample = false }: { report: WorkCheckReport; sample?: boolean }) {
  const t = TONE[r.result];
  const copy = RESULT_COPY[r.result];
  const pct = share(r.authorship);
  return (
    <article aria-label={`Work check report for ${r.applicant}`} className="overflow-hidden rounded-2xl border border-line bg-surface text-left shadow-[var(--shadow)]" data-testid="work-check-report">
      <header className="px-5 pt-5 sm:px-7 sm:pt-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-faint">
          {sample && <span className="rounded-full border border-line px-2 py-0.5 font-medium text-muted">Sample · a made-up applicant</span>}
          <span>Work check · {r.checkedOn}</span>
        </div>
        <h2 className="mt-2 text-xl font-semibold tracking-tight">{r.applicant}</h2>
        <p className="text-sm text-muted">Applied for {r.role}</p>
      </header>

      <div className={cn("mx-5 mt-4 mb-5 rounded-xl border p-4 sm:mx-7 sm:p-5", t.ring)}>
        <p className={cn("flex items-center gap-2 text-lg font-semibold tracking-tight", t.text)}><t.Icon className="size-5" aria-hidden="true" />{copy.label}</p>
        <p className="mt-1 text-sm text-text-2">{copy.line}</p>
        <ol className="mt-3 flex flex-col gap-2">
          {r.reasons.map((x, i) => (
            <li key={i} className="flex gap-2.5 text-[0.9375rem] leading-snug"><span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-surface text-[11px] font-semibold text-muted tabular-nums">{i + 1}</span><span>{x}</span></li>
          ))}
        </ol>
      </div>

      <Section icon={GitCommitHorizontal} title="Is the work theirs?">
        <p className="text-[0.9375rem] font-medium">{r.project.name}</p>
        {r.project.summary && <p className="mt-0.5 text-sm text-muted">{r.project.summary}</p>}
        <p className="mt-0.5 text-xs text-faint">{r.project.where}</p>
        <div className="mt-3" aria-hidden="true">
          <div className="h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-ok" style={{ width: `${pct}%` }} /></div>
        </div>
        <p className="mt-2 text-sm text-text-2">{authorshipLine(r.authorship)}</p>
        <p className="mt-0.5 text-xs text-faint">{accountLine(r.authorship)}</p>
      </Section>

      <Section icon={UserCheck} title="Who saw them do it">
        {r.vouch ? (
          <>
            <p className="text-[0.9375rem]"><span className="font-medium">{r.vouch.name}</span>{(r.vouch.role || r.vouch.org) && <span className="text-muted"> · {[r.vouch.role, r.vouch.org].filter(Boolean).join(", ")}</span>}</p>
            {r.vouch.domain && <p className="text-xs text-faint">Confirmed from a {r.vouch.domain} email address</p>}
            {r.vouch.saw && <blockquote className="mt-2 border-l-2 border-line pl-3 text-sm leading-relaxed text-text-2">&ldquo;{r.vouch.saw}&rdquo;</blockquote>}
          </>
        ) : (
          <p className="text-sm text-muted">Nobody has vouched yet. The applicant can still ask someone who saw the work.</p>
        )}
      </Section>

      <Section icon={MessageSquareText} title="Can they explain it?">
        <p className="text-sm text-muted">Torch asked {COUNT[r.questions.length] ?? r.questions.length} question{r.questions.length === 1 ? "" : "s"} written from this project&apos;s own code. {answersLine(r.questions)}</p>
        <ol className="mt-3 flex flex-col gap-3">
          {r.questions.map((q, i) => (
            <li key={i} className="rounded-lg border border-line bg-surface-2/50 p-3.5">
              <p className="text-sm font-medium">{q.q}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-text-2">&ldquo;{q.answer}&rdquo;</p>
              {/* No note from Torch on this answer: no label either way, rather than a finding it never made. */}
              {q.matches !== null && (
                <p className={cn("mt-2 flex items-start gap-1.5 text-xs", q.matches ? "text-ok" : "text-wait")}>
                  {q.matches ? <Check className="mt-px size-3.5 shrink-0" aria-hidden="true" /> : <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden="true" />}
                  <span><span className="font-semibold">{q.matches ? "Matches the code" : "Thin"}</span>{q.note ? ` · ${q.note}` : ""}</span>
                </p>
              )}
            </li>
          ))}
        </ol>
      </Section>

      <Section icon={AlertTriangle} title="Warning signs">
        {r.flags.length ? (
          <ul className="flex flex-col gap-1.5">{r.flags.map((f) => <li key={f} className="flex gap-2 text-sm text-text-2"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-wait" aria-hidden="true" />{f}</li>)}</ul>
        ) : (
          <p className="text-sm text-text-2">None found.</p>
        )}
        <p className="mt-3 text-xs text-faint">Torch checked: {CHECKED.join("; ").toLowerCase()}.</p>
      </Section>

      <footer className="flex items-start gap-2 border-t border-line bg-surface-2/50 px-5 py-4 text-xs leading-relaxed text-muted sm:px-7">
        <ShieldCheck className="mt-px size-4 shrink-0" aria-hidden="true" />
        <span>Torch explains; your team decides. This is proof the applicant chose to share, not a background check.</span>
      </footer>
    </article>
  );
}
