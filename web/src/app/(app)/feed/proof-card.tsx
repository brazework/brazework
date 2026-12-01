import { Sparkles } from "lucide-react";
import { VerifiedStamp, VouchStamp } from "@/components/app/verified-seal";
import Link from "next/link";
import { Avatar } from "@/components/ui";
import { timeAgo } from "@/lib/forge";

// A club-verified milestone in the feed: the thing Brazework exists for. Someone did the work, their
// club checked it, and anyone can open the project to see the evidence.
export type Proof = {
  id: string; title: string; detail: string; reviewed_at: string; community_id: string | null; community_name: string; reviewer_name: string; vouched_by?: string;
  project: { id: string; title: string }; owner: { id: string; first: string; last: string; avatar: string | null };
};

export function ProofCard({ p, reason = "" }: { p: Proof; reason?: string }) {
  return (
    <article className="glass-card rounded-2xl p-5 sm:ring-1 sm:ring-ok/30 sm:bg-[color-mix(in_oklab,var(--ok)_4%,var(--surface))] max-sm:border-l-2 max-sm:border-l-ok/60 max-sm:pl-3.5 max-sm:rounded-none max-sm:border-x-0 max-sm:border-t-0 max-sm:bg-transparent max-sm:px-0 max-sm:pt-1 max-sm:pb-5 max-sm:shadow-none sm:p-6">
      {reason && <p className="mb-3 flex items-center gap-1.5 text-xs text-faint"><Sparkles className="size-3.5 shrink-0" /> {reason}</p>}
      {p.vouched_by ? <VouchStamp by={p.vouched_by} when={timeAgo(p.reviewed_at)} /> : <VerifiedStamp club={p.community_name} clubId={p.community_id ?? undefined} by={p.reviewer_name} when={timeAgo(p.reviewed_at)} />}

      <div className="mt-4 flex items-start gap-3">
        <Link prefetch={false} href={`/u/${p.owner.id}`} tabIndex={-1} aria-hidden="true" className="shrink-0"><Avatar first={p.owner.first} last={p.owner.last} size={40} src={p.owner.avatar} /></Link>
        <div className="min-w-0">
          <p className="text-[15px] leading-snug text-text-2">
            <Link prefetch={false} href={`/u/${p.owner.id}`} className="font-medium text-text hover:underline">{`${p.owner.first} ${p.owner.last}`.trim()}</Link> hit a milestone on{" "}
            <Link prefetch={false} href={`/projects/${p.project.id}`} className="font-medium text-text hover:underline">{p.project.title}</Link>
          </p>
          <p className="mt-2 text-lg font-semibold tracking-tight">{p.title}</p>
          {p.detail && <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-muted">{p.detail}</p>}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs text-faint">
        <span className="font-medium text-ok">Signed work</span>
        <Link prefetch={false} href={`/projects/${p.project.id}`} className="font-medium text-text hover:underline">See the project →</Link>
      </div>
    </article>
  );
}
