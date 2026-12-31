import { Seam } from "@/components/app/seam";
import Link from "next/link";
import { Avatar } from "@/components/ui";
import { timeAgo } from "@/lib/forge";
import { Stage } from "./stage";
import type { Look } from "./look";
import { parseVouch, vouchRole } from "@/lib/proof-graph";

// A club-verified milestone in the feed: the thing Brazework exists for. Someone did the work, their
// club checked it, and anyone can open the project to see the evidence.
// Depth pass (2026-11-30): it stands apart from posts in proof's own colour, never copper. The seal and
// who signed sit in a faint green band at the top, and the milestone is the biggest line in the card.
export type Proof = {
  id: string; title: string; detail: string; reviewed_at: string; community_id: string | null; community_name: string; reviewer_name: string; vouched_by?: string; /** The officer who signed, when they are a member. */ reviewer_id?: string | null;
  project: { id: string; title: string }; look?: Look | null; owner: { id: string; first: string; last: string; avatar: string | null; /** A local test account (headline starts with Sample): say so on the card. */ sample?: boolean };
};

export function ProofCard({ p, reason = "" }: { p: Proof; reason?: string }) {
  // "Dr. Priya Lee, Assistant Professor · utexas.edu" signs as "Dr. Priya Lee" (parseVouch, proof-graph.ts).
  const v = p.vouched_by ? parseVouch(p.vouched_by) : null, by = (v ? v.name || p.reviewer_name : p.reviewer_name)?.trim() || p.community_name || "Someone who saw it";
  const name = `${p.owner.first} ${p.owner.last}`.trim();
  return (
    <article className="sc sc-signed">
      {p.look && <Stage look={p.look} alt={p.project.title} />}
      <div className={`sc-card ${p.look ? "glass-over" : "pane"}`}>
        {reason && <p className="post-reason sr-only">{reason}</p>}
        <Seam big title={p.title} detail={p.detail} by={by} role={(v && vouchRole(v)) || p.community_name} href={`/projects/${p.project.id}`} byHref={p.reviewer_id ? `/u/${p.reviewer_id}` : p.community_id ? `/c/${p.community_id}` : ""} />
        <p className="sc-from"><Link prefetch={false} href={`/u/${p.owner.id}`} className="sc-face"><Avatar first={p.owner.first} last={p.owner.last} size={26} src={p.owner.avatar} /> {name}</Link>{p.owner.sample && <em className="sc-sample">Sample</em>}<Link prefetch={false} href={`/projects/${p.project.id}`}>{p.project.title}</Link><span suppressHydrationWarning>{timeAgo(p.reviewed_at)}</span></p>
      </div>
    </article>
  );
}
