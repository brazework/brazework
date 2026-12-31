import Link from "next/link";
import { buildProofGraph, graphHeadline, type GraphMilestone, type ProofFacts } from "@/lib/proof-graph";
import { proofTrend } from "@/lib/proof-trend";
import { brainFacts } from "@/lib/record-brain";
import { verifyDay } from "@/lib/verify-public";
import { RecordBrain } from "./record-brain";

// The brain (record-brain.tsx) with the facts it stands on: the sentence they make, and every one of them
// as a list, which is the version a screen reader reads. On a profile and on a shared link (/g/<token>).
export function RecordBrainCard({ member, milestones, own, mode, action, initialQuestion }: {
  member: { id: string; name: string; first: string }; milestones: (GraphMilestone & { detail?: string | null })[]; own: boolean; mode?: "ask" | "read"; action?: React.ReactNode; initialQuestion?: string;
}) {
  const { totals, facts } = buildProofGraph({ member, milestones });
  // An empty record is its owner's business: it shows them what the first signature lights up.
  if (!totals.milestones && !own) return null;
  return (
    <RecordBrain member={member} facts={brainFacts(milestones)} own={own} mode={mode} initialQuestion={initialQuestion}
      headline={totals.milestones ? graphHeadline(totals) : "Nothing signed yet. The first result someone signs lights up here."}
      recent={proofTrend(facts).recent} action={totals.milestones ? action : undefined} list={totals.milestones ? <FactList facts={facts} /> : undefined} />
  );
}

function FactList({ facts }: { facts: ProofFacts }) {
  const link = "text-[var(--ink)] underline-offset-4 hover:underline";
  return (
    <ul data-proof-graph-list className="mt-3 space-y-4 text-sm text-[var(--ink-2)]">
      {facts.map((p) => (
        <li key={p.project.id}>
          <p className="font-medium text-[var(--ink)]">{p.project.title}</p>
          <ul className="mt-1.5 space-y-2 border-l border-[var(--hair)] pl-3">
            {p.milestones.map((m) => (
              <li key={m.id}>
                <Link href={`/v/${encodeURIComponent(m.id)}`} prefetch={false} className={link}>{m.title}</Link>
                {m.achieved_on && <span>, {verifyDay(m.achieved_on)}</span>}
                <ul className="mt-0.5">
                  {m.signatures.map((s) => (
                    <li key={s.personKey}>
                      Signed by <Link href={s.personHref} prefetch={false} className={link}>{s.person}</Link>
                      {[s.role, s.title].filter(Boolean).length > 0 && <>, {[s.role, s.title].filter(Boolean).join(", ")}</>}
                      {s.org && <>, <Link href={s.orgHref} prefetch={false} className={link}>{s.org}</Link></>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
