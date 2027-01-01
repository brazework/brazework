"use client";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, Check, Flame, Loader2, Search, Settings2, ShieldCheck, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Avatar } from "@/components/ui";
import { Celebrate } from "@/components/app/celebrate";
import { PRIVACY_LABEL, TYPE_LABEL, membersLabel, type Community, type Role } from "@/lib/communities";
import { cn } from "@/lib/forge";
import { CommunityBadge, MetaLine, RoleChip } from "./_components/badge";
import { joinCommunity } from "./actions";
import { MemberFaces, type Face } from "@/components/network/member-faces";

// A club's pulse: a few faces, member ids for the live online count, and posts this week.
// For your own clubs: what's next on the calendar, and (officers) how many results wait for a signature.
export type Pulse = { /** A photo of what they've been making. */ pic?: string; faces: Face[]; ids: string[]; week: number; next?: { id: string; title: string; when: string } | null; verify?: number };
type Item = { c: Community; role?: Role; pulse?: Pulse };

// Communities as a live grid: search and field filters apply as you type, cards glide into
// place, and Discover cards can be joined right from the grid.
export function CommunityGrid({ items, discover = false, initialQuery = "", empty }: { items: Item[]; discover?: boolean; initialQuery?: string; empty: React.ReactNode }) {
  const [q, setQ] = useState(initialQuery);
  const [field, setField] = useState<string | null>(null);
  // The fields present, most common first, as quick filters.
  const fields = useMemo(() => {
    const n = new Map<string, number>();
    for (const { c } of items) if (c.field) n.set(c.field, (n.get(c.field) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([f]) => f);
  }, [items]);
  const needle = q.trim().toLowerCase();
  const shown = items.filter(({ c }) => (!field || c.field === field) && (!needle || `${c.name} ${c.about} ${c.field} ${(c.topics ?? []).join(" ")}`.toLowerCase().includes(needle)));

  if (!items.length) return <>{empty}</>;
  return (
    <div>
      {(discover || items.length > 4) && (
        <div className="mb-4 flex flex-col gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-faint" />
            <label htmlFor="cq" className="sr-only">Search communities</label>
            <input id="cq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, field or topic" className="h-10 w-full rounded-lg border border-line bg-surface pr-10 pl-9 text-[max(12px,0.8438rem)] outline-none transition placeholder:text-faint hover:border-line-strong focus:border-line-strong focus:ring-[3px] focus:ring-text/8" />
            {q && <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="absolute top-1/2 right-3 grid size-7 -translate-y-1/2 place-items-center rounded-full text-faint hover:bg-hover hover:text-text"><X className="size-4" /></button>}
          </div>
          {fields.length > 1 && (
            <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
              {[null, ...fields].map((f) => (
                <button key={f ?? "all"} type="button" aria-pressed={field === f} onClick={() => setField(f)} className={cn("relative inline-flex h-7 shrink-0 items-center rounded-md border px-2 text-[max(12px,0.7812rem)] transition active:scale-95", field === f ? "border-transparent font-medium text-on-accent" : "border-line bg-surface text-text-2 hover:border-line-strong hover:text-text")}>
                  {field === f && <motion.span layoutId={`field-${discover ? "d" : "m"}`} className="bg-text absolute inset-0 rounded-md" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                  <span className="relative">{f ?? "All fields"}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <motion.div layout className={cn("grid grid-cols-1 items-start gap-5", discover ? "sm:grid-cols-2 2xl:grid-cols-3" : "gap-6 lg:grid-cols-2")}>
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map(({ c, role, pulse }, i) => (
            <motion.div key={c.id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.3, delay: Math.min(i, 8) * 0.03 }}>
              {role ? <ClubRow c={c} role={role} pulse={pulse} /> : <CommunityCard c={c} joinable={discover} pulse={pulse} />}
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      {!shown.length && <p className="rounded-xl border border-line bg-surface px-6 py-8 text-center text-[max(12px,0.8125rem)] text-muted">Nothing matches {needle ? <>&ldquo;{q}&rdquo;</> : "that filter"}. <button type="button" onClick={() => { setQ(""); setField(null); }} className="underline underline-offset-4 hover:text-text">Clear filters</button></p>}
    </div>
  );
}

// One of your groups (2026-12-30): a room with its people in it. Their faces are the largest thing, then its name, then
// the one or two things going on.
export function ClubRow({ c, role, pulse }: { c: Community; role: Role; pulse?: Pulse }) {
  const verify = pulse?.verify ?? 0, officer = role !== "member", week = pulse?.week ?? 0;
  const pill = "relative z-10 inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[max(13px,0.875rem)] font-medium transition";
  return (
    <article className="gp-room">
      <div className="gp-faces" data-pic={pulse?.pic ? "" : undefined} aria-hidden="true">
        {pulse?.pic && <Image src={pulse.pic} alt="" fill unoptimized sizes="(min-width: 60rem) 30rem, 100vw" />}
        {(pulse?.faces ?? []).slice(0, 7).map((f) => <Avatar key={f.uid} first={f.first} last={f.last} src={f.avatar ?? null} size={pulse?.pic ? 40 : 60} />)}
        {c.member_count > 7 && <span>+{c.member_count - 7}</span>}
      </div>
      <div className="gp-name">
        <CommunityBadge id={c.id} name={c.name} logo={c.logo_path} accent={c.accent} size={44} />
        <div className="min-w-0">
          {/* The name's link covers the whole room; the links and buttons sit above it. */}
          <h2><Link href={`/c/${c.id}`}>{c.name}</Link></h2>
          <MetaLine parts={[membersLabel(c.member_count), c.field, TYPE_LABEL[c.type]]} />
        </div>
        {officer && <RoleChip role={role} />}
      </div>
      {(c.tagline || c.about) && <p className="gp-about">{c.tagline || c.about}</p>}
      <div className="gp-on">
        <p>{pulse?.next ? <>Next: <Link href={`/events/${pulse.next.id}`}>{pulse.next.title}</Link>, {pulse.next.when}</> : week ? `${week} post${week === 1 ? "" : "s"} this week` : "Quiet this week"}</p>
        <div className="flex flex-wrap gap-2">
          {verify > 0 && <Link href={`/c/${c.id}/manage?tab=verify`} className={cn(pill, "btn-ink")}><ShieldCheck className="size-4" /> {verify} to verify</Link>}
          <Link href={`/c/${c.id}?tab=events`} className={cn(pill, "border border-line hover:border-line-strong hover:bg-hover")}><CalendarDays className="size-4" /> Events</Link>
          {officer && <Link href={`/c/${c.id}/manage`} className={cn(pill, "text-text-2 hover:bg-hover hover:text-text")}><Settings2 className="size-4" /> Manage</Link>}
        </div>
      </div>
    </article>
  );
}

// A club you could join: its cover, who it is in two lines, and Join right on the card.
export function CommunityCard({ c, role, joinable, pulse }: { c: Community; role?: Role; joinable: boolean; pulse?: Pulse }) {
  // What they make first, when there's a photo of it, then the club's badge and name.
  return (
    <article className="bench-card group relative flex h-full flex-col rounded-3xl border border-line bg-surface p-5">
      {pulse?.pic && <span className="gp-shot"><Image src={pulse.pic} alt="" fill unoptimized sizes="24rem" /></span>}
      <div className="flex items-start gap-3">
        <CommunityBadge id={c.id} name={c.name} logo={c.logo_path} accent={c.accent} size={36} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link href={`/c/${c.id}`} className="line-clamp-2 text-[max(13px,0.9062rem)] leading-snug font-semibold after:absolute after:inset-0 after:rounded-3xl after:content-[''] group-hover:underline">{c.name}</Link>
            {role && role !== "member" && <RoleChip role={role} />}
          </div>
          <MetaLine parts={[membersLabel(c.member_count), PRIVACY_LABEL[c.privacy], c.field]} />
        </div>
        {pulse && pulse.week > 0 && <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-medium text-text-2 tabular-nums"><Flame className="size-3" /> {pulse.week} this week</span>}
      </div>
      <p className="mt-2 line-clamp-2 flex-1 text-[max(12px,0.8438rem)] text-text-2">{c.tagline || c.about}</p>
      <div className="mt-3 flex items-center justify-between gap-3">
        {pulse ? <MemberFaces faces={pulse.faces} ids={pulse.ids} total={c.member_count} size={22} /> : <span />}
        {joinable && <div className="relative z-10"><QuickJoin c={c} /></div>}
      </div>
    </article>
  );
}

function QuickJoin({ c }: { c: Community }) {
  const [state, setState] = useState<"none" | "joined" | "requested">("none");
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  if (state !== "none")
    return (
      <span className="relative inline-flex h-8 items-center gap-1.5 rounded-md bg-[color-mix(in_oklab,var(--ok)_14%,transparent)] px-3 text-[max(12px,0.8125rem)] font-medium text-ok">
        {state === "joined" && <Celebrate pieces={18} />}
        <Check className="size-4" /> {state === "joined" ? "Joined" : "Requested"}
      </span>
    );
  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => {
          const r = await joinCommunity(c.id);
          if (r.ok) setState(c.privacy === "public" ? "joined" : "requested");
          else setMsg(r.message);
        })}
        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-text px-3 text-[max(12px,0.8125rem)] font-medium text-surface transition active:scale-95 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" />} {c.privacy === "public" ? "Join" : "Ask to join"}
      </button>
      {msg && <span role="alert" className="text-xs text-danger">{msg}</span>}
    </span>
  );
}
