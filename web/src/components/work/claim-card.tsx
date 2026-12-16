import { BadgeCheck, Lock } from "lucide-react";
import { cn } from "@/lib/forge";
import type { Metric } from "@/lib/weekly-drafts";
import { SignedBadge, type Signer } from "./signed-badge";

// One signed claim as a company or a shared link shows it (Linear BRA-150). Built to be read at a glance:
// the result first, large (the first number the engineer kept, like "-18%  weight"), then the claim in
// at most two lines, the skills, and who signed. The whole sentence is one click away, never hidden.
//
// A sealed claim (sign now, show later; supabase/engineer-record.sql) shows only what its owner chose to
// show: the outline, the skills, the year, and the signer's role. Never the words, the numbers, the exact
// date or the signer's company, which together could give away an unannounced project.

export type OpenClaim = { id: string; sealed?: false; claim: string; skills: string[]; metrics: Metric[]; achieved_on?: string; signer: Signer };
export type SealedClaim = { id: string; sealed: true; outline: string; skills: string[]; year: number; release_on: string | null;
  signer: { title: string; kind?: string; valid: boolean } | null };
export type AnyClaim = OpenClaim | SealedClaim;

const monthYear = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", year: "numeric" });

function Skills({ skills }: { skills: string[] }) {
  if (!skills.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {skills.slice(0, 5).map((s) => <span key={s} className="rounded-md border border-line px-2 py-0.5 text-xs text-muted">{s}</span>)}
    </div>
  );
}

export function ClaimCard({ c, compact = false }: { c: AnyClaim; compact?: boolean }) {
  if (c.sealed) {
    return (
      <article className={cn("rounded-xl border border-dashed border-line-strong bg-surface-2/50", compact ? "p-4" : "p-5")}>
        <p className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted">
          <Lock className="size-3.5" aria-hidden="true" />
          {c.release_on ? `Sealed · opens ${monthYear(c.release_on)}` : "Sealed · shared when cleared"}
          <span className="font-normal text-faint">· {c.year}</span>
        </p>
        <p className="mt-2 text-[17px] leading-snug font-medium text-text">{c.outline}</p>
        <Skills skills={c.skills} />
        {c.signer && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-text-2">
            <BadgeCheck className={cn("size-4", c.signer.valid ? "text-emerald-600" : "text-amber-600")} aria-hidden="true" />
            Signed by {c.signer.title ? `a ${c.signer.title}` : "someone who saw it"}, from a {c.signer.kind === "school" ? "school" : "work"} address
          </p>
        )}
        <p className="mt-2 text-xs text-faint">The details stay private until the engineer releases them. Ask about the skills, not the project.</p>
      </article>
    );
  }
  const lead = c.metrics[0];
  return (
    <article className={cn("rounded-xl bg-surface", compact ? "p-4" : "panel-raised p-5")}>
      <div className="flex items-start gap-4">
        {lead && (
          <div className="shrink-0 rounded-lg bg-surface-2 px-3 py-2 text-center">
            <p className="font-mono text-2xl leading-none font-semibold tracking-tight text-text">{lead.change}</p>
            <p className="mt-1 max-w-[7rem] truncate text-[11px] text-muted">{lead.label}</p>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <details className="group">
            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <p className="line-clamp-2 text-[15px] leading-snug font-medium text-text group-open:line-clamp-none">{c.claim}</p>
              {c.claim.length > 110 && <span className="mt-1 inline-block text-xs text-faint group-open:hidden">Read all</span>}
            </summary>
            {c.metrics.length > 1 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {c.metrics.slice(1).map((m, i) => <span key={i} className="rounded-md bg-surface-2 px-2 py-0.5 text-xs text-text-2">{m.label} <b className="font-mono">{m.change}</b></span>)}
              </div>
            )}
          </details>
          {c.achieved_on && <p className="mt-1 text-xs text-faint">{monthYear(c.achieved_on)}</p>}
        </div>
      </div>
      <Skills skills={c.skills} />
      <SignedBadge s={c.signer} />
    </article>
  );
}
