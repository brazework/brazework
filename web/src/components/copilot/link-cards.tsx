"use client";
import { Lock, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { CommunityBadge } from "@/app/(app)/communities/_components/badge";
import { MessageBody } from "@/components/share/message-body";
import { clubPreview, personPreview, projectPreview } from "@/lib/share";

type ClubP = Awaited<ReturnType<typeof clubPreview>>;
type PersonP = Awaited<ReturnType<typeof personPreview>>;
const cache = new Map<string, Promise<ClubP | PersonP>>();
const load = (kind: "c" | "u", id: string) => {
  const key = `${kind}:${id}`;
  if (!cache.has(key)) cache.set(key, (kind === "c" ? clubPreview(id) : personPreview(id)).catch(() => null));
  return cache.get(key)!;
};

// The clubs, events, people, projects and posts an answer points to, as real cards under it.
export function LinkCards({ paths }: { paths: string[] }) {
  if (!paths.length) return null;
  return (
    <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
      {paths.map((p) => {
        const [, kind, id] = p.split("/");
        return <div key={p} className="shrink-0">{kind === "c" || kind === "u" ? <Entity kind={kind} id={id} /> : kind === "projects" ? <WorkTile id={id} /> : <MessageBody body={p} />}</div>;
      })}
    </div>
  );
}

type WorkP = Awaited<ReturnType<typeof projectPreview>>;
const works = new Map<string, Promise<WorkP>>();
/** A project in an answer: its own photo, and who signed what. */
function WorkTile({ id }: { id: string }) {
  const [p, setP] = useState<WorkP | undefined>(undefined);
  useEffect(() => {
    let live = true;
    if (!works.has(id)) works.set(id, projectPreview(id).catch(() => null));
    void works.get(id)!.then((r) => { if (live) setP(r); });
    return () => { live = false; };
  }, [id]);
  if (p === null) return null;
  return (
    <Link href={`/projects/${id}`} className="lc-work" aria-busy={p === undefined || undefined}>
      {p?.pic ? <Image src={p.pic} alt={`Photo of ${p.title}`} fill unoptimized sizes="18rem" /> : p && <i>{p.summary || p.title}</i>}
      {p && <span className="glass-over"><b>{p.title}</b>{p.signed ? <em data-ok="">{p.signed.title}. Signed by {p.signed.by}</em> : p.owner && <em>{p.owner}</em>}</span>}
    </Link>
  );
}

function Entity({ kind, id }: { kind: "c" | "u"; id: string }) {
  const [p, setP] = useState<ClubP | PersonP | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void load(kind, id).then((r) => { if (live) setP(r); });
    return () => { live = false; };
  }, [kind, id]);
  // Someone who shows their work: the work first, then who made it.
  if (p && "first" in p && p.pic) return <Link href={`/u/${id}`} className="lc-work"><Image src={p.pic} alt={`Work by ${p.first} ${p.last}`} fill unoptimized sizes="18rem" /><span className="glass-over"><b>{p.first} {p.last}</b><em>{p.headline}</em></span></Link>;
  return (
    <Link href={`/${kind}/${id}`} className="flex w-64 max-w-full items-center gap-3 rounded-2xl border border-line bg-surface/80 p-3 text-left transition hover:border-line-strong">
      {p === undefined ? (
        <span className="block h-10 w-full animate-pulse rounded-lg bg-raised" />
      ) : p && "name" in p ? (
        <>
          <CommunityBadge id={p.id} name={p.name} size={40} logo={p.logo} accent={p.accent} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{p.name}</span>
            <span className="mt-0.5 flex items-center gap-1 text-xs text-faint"><Users className="size-3" /> {p.members} {p.members === 1 ? "member" : "members"}{p.privacy === "approval" && <><Lock className="ml-1 size-3" /> Approval</>}</span>
            {p.about && <span className="mt-0.5 line-clamp-1 block text-xs text-muted">{p.about}</span>}
          </span>
        </>
      ) : p && "first" in p ? (
        <>
          <Avatar first={p.first} last={p.last} size={40} src={p.avatar} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{p.first} {p.last}</span>
            {p.headline && <span className="line-clamp-2 block text-xs leading-snug text-muted">{p.headline}</span>}
          </span>
        </>
      ) : (
        <span className="text-xs text-muted">{kind === "c" ? "This club isn't available." : "This profile isn't available."}</span>
      )}
    </Link>
  );
}
