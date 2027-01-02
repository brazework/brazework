"use client";
import { CheckCircle2, Lock } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Scrub } from "@/app/(app)/feed/scrub";
import type { Look } from "@/app/(app)/feed/look";
import type { Take } from "@/app/(app)/feed/takes";
import { Seam } from "@/components/app/seam";
import { WorkLook } from "@/components/app/work-look";
import { WorkCover } from "@/components/work/cover";
import { Avatar } from "@/components/ui";
import { timeAgo } from "@/lib/forge";
import { inShort, same, withoutTitle } from "@/lib/in-short";
import { figureOf } from "@/lib/result-figure";
import { ResultFigure } from "@/components/work/result-plate";
import "./project.css";

const PART = { broke: "What broke", fix: "The fix", result: "The result" } as const;

/** The top of a project (2026-12-31): the work beside what it is, on one sheet. With two or more photos you slide from the
 *  first version to the latest. Everything is said once, and nothing that is zero is shown. */
export function ProjectHero({ title, summary, look, takes, live, last, isPrivate, club, owner, people, signed, waiting, adding, children }: {
  title: string; summary: string; look: Look | null; takes: Take[]; live: "shipped" | "building" | "quiet"; last: number | null; isPrivate: boolean; club: { id: string; name: string } | null; adding: React.ReactNode;
  owner: { id: string; first: string; last: string; name: string; line: string; photo: string | null }; people: number; signed: { id: string; title: string; by: string; open: boolean }[]; waiting: string[]; children: React.ReactNode;
}) {
  const [lost, setLost] = useState(false);
  const words = withoutTitle(title, summary), parts = inShort(words);
  // No photo yet: the number in the result, drawn. What the heading already says isn't said again.
  const figure = figureOf(signed[0]?.title ?? title);
  return (
    <section aria-label="Project" className="pj">
      <div className="pj-top pane">
        <div className="pj-look">{takes.length > 1 ? <Scrub takes={takes} at={takes.at(-1)!.post} alt={title} /> : look && !lost ? <WorkLook look={look} alt={title} live={look.kind !== "image"} wide onLost={() => setLost(true)} /> : <>{figure ? <ResultFigure f={figure} /> : <WorkCover title={signed[0] && !same(signed[0].title, title) ? signed[0].title : title} seed={title} line={signed[0] ? `${signed[0].by} saw it and signed` : ""} big />}{adding}</>}</div>
        <div className="pj-say">
          <p className="pj-state">
            {live === "shipped" ? <span><CheckCircle2 aria-hidden="true" /> Finished</span> : <span>{live === "building" && <i aria-hidden="true" />}{!last ? "Just started" : timeAgo(new Date(last).toISOString()) === "now" ? "Worked on just now" : `Last worked on ${timeAgo(new Date(last).toISOString())} ago`}</span>}
            {isPrivate && <span><Lock aria-hidden="true" /> Private</span>}
            {club && <Link href={`/c/${club.id}`}>{club.name}</Link>}
          </p>
          <h1>{title}</h1>
          <div className="pj-who"><Link href={`/u/${owner.id}`}><Avatar first={owner.first} last={owner.last} src={owner.photo} size={34} /><span><b>{owner.name}{people > 1 && ` and ${people - 1} ${people === 2 ? "other" : "others"}`}</b>{owner.line && <em>{owner.line}</em>}</span></Link></div>
          {signed[0] ? <div className="pj-signed"><Seam title={same(signed[0].title, title) ? "" : signed[0].title} by={signed[0].by} href={signed[0].open ? `/v/${signed[0].id}` : "#milestones"} />{signed.length > 1 && <a href="#milestones">{signed.length - 1} more signed</a>}</div>
            : waiting[0] ? <p className="pj-wait"><i aria-hidden="true" /><span>{!same(waiting[0], title) && <b>{waiting[0]}</b>}Waiting for a signature</span></p> : null}
          <div className="pj-go">{children}</div>
        </div>
      </div>
      {parts.length ? <dl className="pj-short pane">{parts.map((p) => <div key={p.kind} data-k={p.kind}><dt>{PART[p.kind]}</dt><dd>{p.text}</dd></div>)}</dl> : words && <p className="pj-words">{words}</p>}
    </section>
  );
}
