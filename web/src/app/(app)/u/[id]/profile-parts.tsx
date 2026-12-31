import { ArrowRight, BadgeCheck, ChevronDown, Users } from "lucide-react";
import Link from "next/link";
import { Seam } from "@/components/app/seam";
import { ProStamp } from "@/components/app/verified-seal";
import { parseVouch, vouchRole } from "@/lib/proof-graph";
import { evidenceHref, signedOn, signerRole } from "@/lib/signed-result";
import { CommunityBadge } from "../../communities/_components/badge";
import { cn } from "@/lib/forge";
import { confirmedBy, ledTitle, type StudyProof } from "@/lib/study";

// Pieces of the profile page that need no state: profile strength (your own profile), the proof
// timeline, what you share with this person, and the small titled cards in the sidebar.

export function SideCard({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow)]", className)}>
      <h2 className="text-[max(12px,0.75rem)] font-medium text-muted">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

export type Step = { done: boolean; label: string; href: string };

export type ProofItem = { id: string; title: string; detail: string; achieved_on: string; community_id: string | null; community_name: string; reviewer_name: string; vouched_by?: string;
  // BRA-100: the signer's role and when they signed, and whether a verified employer can see it.
  reviewer_role?: string | null; reviewed_at?: string | null; private?: boolean; project_private?: boolean; in_class?: boolean; project: { id: string; title: string }; pro?: { name: string; title: string; employer: string; note: string; at: string }[] };

// Club-verified milestones, newest first: the strongest thing on a profile.
// `led`: study groups they led, as their members confirmed (supabase/study-groups.sql), after the work.
export function ProofTimeline({ items, own, led = [], pictures = {} }: { items: ProofItem[]; own: boolean; led?: StudyProof[]; /** A photo of each project. */ pictures?: Record<string, string> }) {
  if (!items.length && !led.length)
    return own ? (
      <section className="rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow)] sm:p-5">
        <h2 className="flex items-center gap-2 text-[max(13px,0.875rem)] font-semibold"><BadgeCheck className="size-4" /> Proof</h2>
        <p className="mt-1 text-sm text-muted">Hit a milestone on a project? Ask someone who saw it to sign it (your club, a professor, a coworker), and it shows here with their name on it.</p>
        <a href="#projects" className="mt-3 inline-flex items-center gap-1 text-sm font-medium hover:underline">Open your projects <ArrowRight className="size-3.5" /></a>
      </section>
    ) : null;
  return (
    <section aria-label="Club-verified work" className="pf-signed">
      <h2 className="sr-only">Signed by people who saw it</h2>
      <ol className="pf-seams">
        {items.slice(0, SHOWN).map((m) => <ProofRow key={m.id} m={m} own={own} picture={pictures[m.project.id]} />)}
        {led.slice(0, 4).map((s) => (
          <li key={`study-${s.community_id}`} className="relative flex gap-3">
            <CommunityBadge id={s.community_id} name={s.name} size={32} className="relative shrink-0 rounded-full ring-4 ring-surface" />
            <div className="min-w-0">
              <p className="font-medium leading-snug">{ledTitle(s)}</p>
              <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-ok"><BadgeCheck className="size-3.5" /> {confirmedBy(s.n)}{s.term ? ` · ${s.term}` : ""}</p>
              <p className="mt-1 text-xs text-muted">In <Link href={`/c/${s.community_id}`} className="hover:text-text hover:underline">{s.name}</Link></p>
            </div>
          </li>
        ))}
      </ol>
      {/* The rest fold away, so the projects below stay near the top of the page. A plain <details>: it
          opens without the page's script, and the browser's find-in-page opens it too. */}
      {items.length > SHOWN && (
        <details className="group mt-4">
          <summary className="inline-flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium text-text-2 transition hover:border-line-strong hover:text-text [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Show {items.length - SHOWN} more</span><span className="hidden group-open:inline">Show fewer</span>
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ol className="pf-seams mt-10">
            {items.slice(SHOWN).map((m) => <ProofRow key={m.id} m={m} own={own} picture={pictures[m.project.id]} />)}
          </ol>
        </details>
      )}
    </section>
  );
}

// Signed work shown before "Show more"; the rest fold away (ProofTimeline).
const SHOWN = 3;

// One signed result in the proof list, drawn as the signed-result row School and Talent use too
// (BRA-100): the outcome, who signed it with their role and the date, and View evidence for work a
// verified employer can see. On your own Record it says who can see it; the controls to change that
// stay on the project's log (milestones.tsx), where the title opens it.
function ProofRow({ m, own, picture }: { m: ProofItem; own: boolean; picture?: string }) {
  const shared = m.private === false && m.project_private === false, v = m.vouched_by ? parseVouch(m.vouched_by) : null;
  return (
    <li data-pic={picture ? "" : undefined}>
      {picture && <Link href={`/projects/${m.project.id}`} tabIndex={-1} aria-hidden="true" className="pf-pic"><img src={picture} alt="" loading="lazy" /></Link> /* eslint-disable-line @next/next/no-img-element */}
      <Seam title={m.title} detail={m.detail} by={(v?.name || m.reviewer_name || "Someone who saw it").trim()} role={(v && vouchRole(v)) || [m.reviewer_role && signerRole(m.reviewer_role, m.in_class), m.community_name].filter(Boolean).join(", ")} href={shared ? evidenceHref(m.id) : `/projects/${m.project.id}`} />
      <p className="pf-from">{m.project.title && <Link href={`/projects/${m.project.id}`}>{m.project.title}</Link>}<span>{signedOn(m.achieved_on)}</span>{own && m.private !== undefined && <span>{shared ? "Anyone can check it" : "Only you can see this"}</span>}</p>
      {m.pro?.map((r) => <ProStamp key={r.name + r.at} name={r.name} title={r.title} employer={r.employer} note={r.note} className="mt-1.5" />)}
    </li>
  );
}

// For visitors: what you have in common (clubs you're both in, people you follow who follow them).
export function SharedContext({ clubs, mutual, mutualCount }: { clubs: { id: string; name: string }[]; mutual: string[]; mutualCount: number }) {
  if (!clubs.length && !mutualCount) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9375rem] text-text-2">
      <Users className="size-4 shrink-0 text-faint" />
      {clubs.length > 0 && <span>You&apos;re both in {clubs.slice(0, 2).map((c, i) => <span key={c.id}>{i > 0 && " and "}<Link href={`/c/${c.id}`} className="font-medium text-text hover:underline">{c.name}</Link></span>)}{clubs.length > 2 && ` and ${clubs.length - 2} more`}.</span>}
      {mutualCount > 0 && <span>{followedBy(mutual.filter(Boolean).slice(0, 2), mutualCount)}</span>}
    </p>
  );
}

// "Followed by Maya and Ben, who you follow." / "Followed by Maya, Ben and 3 others you follow."
export function followedBy(names: string[], total: number) {
  if (!names.length) return `Followed by ${total} ${total === 1 ? "person" : "people"} you follow.`;
  const rest = total - names.length;
  if (rest <= 0) return `Followed by ${names.join(" and ")}, who you follow.`;
  return `Followed by ${names.join(", ")} and ${rest} ${rest === 1 ? "other" : "others"} you follow.`;
}
