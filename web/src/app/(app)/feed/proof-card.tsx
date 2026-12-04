import { ArrowRight } from "lucide-react";
import { VerifiedStamp, VouchStamp } from "@/components/app/verified-seal";
import Link from "next/link";
import { Avatar } from "@/components/ui";
import { timeAgo } from "@/lib/forge";
import { parseVouch } from "@/lib/proof-graph";

// A club-verified milestone in the feed: the thing Brazework exists for. Someone did the work, their
// club checked it, and anyone can open the project to see the evidence.
// Depth pass (2026-11-30): it stands apart from posts in proof's own colour, never copper. The seal and
// who signed sit in a faint green band at the top, and the milestone is the biggest line in the card.
export type Proof = {
  id: string; title: string; detail: string; reviewed_at: string; community_id: string | null; community_name: string; reviewer_name: string; vouched_by?: string;
  project: { id: string; title: string }; owner: { id: string; first: string; last: string; avatar: string | null };
};

export function ProofCard({ p, reason = "" }: { p: Proof; reason?: string }) {
  // "Dr. Priya Lee, Assistant Professor · utexas.edu" signs as "Dr. Priya Lee" (parseVouch, proof-graph.ts).
  const hand = (p.vouched_by ? p.reviewer_name || parseVouch(p.vouched_by).name : p.reviewer_name)?.trim();
  return (
    <article className="feed-card overflow-hidden rounded-2xl border-[color-mix(in_oklab,var(--ok)_22%,var(--border))] feed-sheet">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[color-mix(in_oklab,var(--ok)_16%,var(--border))] bg-[color-mix(in_oklab,var(--ok)_6%,var(--surface))] px-5 py-3 sm:px-6">
        {p.vouched_by ? <VouchStamp by={p.vouched_by} when={timeAgo(p.reviewed_at)} /> : <VerifiedStamp club={p.community_name} clubId={p.community_id ?? undefined} by={p.reviewer_name} when={timeAgo(p.reviewed_at)} />}
        {reason && <span className="text-xs text-faint">{reason}</span>}
      </div>

      <div className="flex items-start gap-3 px-5 pt-4 pb-5 sm:px-6 sm:pt-5">
        <Link prefetch={false} href={`/u/${p.owner.id}`} tabIndex={-1} aria-hidden="true" className="shrink-0"><Avatar first={p.owner.first} last={p.owner.last} size={40} src={p.owner.avatar} /></Link>
        <div className="min-w-0">
          <p className="text-sm leading-snug text-text-2">
            <Link prefetch={false} href={`/u/${p.owner.id}`} className="font-semibold text-text hover:underline">{`${p.owner.first} ${p.owner.last}`.trim()}</Link> hit a milestone on{" "}
            <Link prefetch={false} href={`/projects/${p.project.id}`} className="font-medium text-text hover:underline">{p.project.title}</Link>
          </p>
          <p className="mt-1.5 text-xl leading-snug font-semibold tracking-[-0.015em] text-balance">{p.title}</p>
          {p.detail && <p className="mt-1.5 line-clamp-3 text-[15px] leading-relaxed text-muted">{p.detail}</p>}
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-line px-5 py-3 text-xs text-faint sm:px-6">
        {/* The signer's hand, as on the landing page's signed cards (BRA-79); the stamp above prints the name. */}
        <span className="flex min-w-0 items-baseline gap-2">
          {hand && <span aria-hidden="true" className="sig truncate text-[22px] leading-none text-text">{hand}</span>}
          <span className="shrink-0 font-medium text-ok">Signed work</span>
        </span>
        <Link prefetch={false} href={`/projects/${p.project.id}`} className="group/see inline-flex items-center gap-1 font-medium text-text hover:underline">See the project <ArrowRight className="size-3.5 transition group-hover/see:translate-x-0.5" /></Link>
      </div>
    </article>
  );
}
