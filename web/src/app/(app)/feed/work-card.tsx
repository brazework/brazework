"use client";
import Link from "next/link";
import { Avatar } from "@/components/ui";
import { timeAgo } from "@/lib/forge";
import { withoutTitle } from "@/lib/in-short";
import { FollowButton } from "./follow-button";
import type { Look } from "./look";
import { Stage } from "./stage";

// Something someone is building, in the feed, when they've shown it but not written a post about it: their picture or
// 3D part, its name, and what they said it is.
export type Work = { id: string; title: string; summary: string; at: string; look: Look; owner: { id: string; first: string; last: string; headline: string; avatar: string | null } };

export function WorkCard({ w, follow = false }: { w: Work; follow?: boolean }) {
  const words = withoutTitle(w.title, w.summary), name = `${w.owner.first} ${w.owner.last}`.trim();
  return (
    <article className="sc">
      <Stage look={w.look} alt={w.title} />
      <div className="sc-card glass-over">
        <h3 className="sc-title"><Link prefetch={false} href={`/projects/${w.id}`}>{w.title}</Link></h3>
        {words && <p className="sc-sum">{words}</p>}
        <p className="sc-from"><Link prefetch={false} href={`/u/${w.owner.id}`} className="sc-face"><Avatar first={w.owner.first} last={w.owner.last} size={26} src={w.owner.avatar} /> {name}</Link><span suppressHydrationWarning>building this, {timeAgo(w.at)}</span>{follow && <FollowButton id={w.owner.id} name={w.owner.first} />}</p>
      </div>
    </article>
  );
}
