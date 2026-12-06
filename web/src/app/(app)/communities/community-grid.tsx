"use client";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, Check, Flame, GraduationCap, Loader2, Search, Settings2, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Celebrate } from "@/components/app/celebrate";
import { PRIVACY_LABEL, TYPE_LABEL, membersLabel, type Community, type Role } from "@/lib/communities";
import { cn } from "@/lib/forge";
import { CommunityBadge, MetaLine, RoleChip } from "./_components/badge";
import { joinCommunity } from "./actions";
import { MemberFaces, type Face } from "@/components/network/member-faces";
import { SponsoredChip } from "@/components/sponsors/sponsored-chip";

// A club's pulse: a few faces, member ids for the live online count, and posts this week.
// For your own clubs: what's next on the calendar, and (officers) how many results wait for a signature.
// `school`: the university that verified it as one of its clubs (school-links.sql), for the badge.
// `sponsor`: the company sponsoring it this term (sponsor-listings.sql, BRA-108), for "Sponsored by".
export type Pulse = { faces: Face[]; ids: string[]; week: number; next?: { id: string; title: string; when: string } | null; verify?: number; school?: string; sponsor?: string };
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
            <input id="cq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, field or topic" className="h-10 w-full rounded-lg border border-line bg-surface pr-10 pl-9 text-[13.5px] outline-none transition placeholder:text-faint hover:border-line-strong focus:border-line-strong focus:ring-[3px] focus:ring-text/8" />
            {q && <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="absolute top-1/2 right-3 grid size-7 -translate-y-1/2 place-items-center rounded-full text-faint hover:bg-hover hover:text-text"><X className="size-4" /></button>}
          </div>
          {fields.length > 1 && (
            <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
              {[null, ...fields].map((f) => (
                <button key={f ?? "all"} type="button" aria-pressed={field === f} onClick={() => setField(f)} className={cn("relative inline-flex h-7 shrink-0 items-center rounded-md border px-2 text-[12.5px] transition active:scale-95", field === f ? "border-transparent font-medium text-on-accent" : "border-line bg-surface text-text-2 hover:border-line-strong hover:text-text")}>
                  {field === f && <motion.span layoutId={`field-${discover ? "d" : "m"}`} className="bg-text absolute inset-0 rounded-md" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                  <span className="relative">{f ?? "All fields"}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <motion.div layout className={cn("grid grid-cols-1 gap-5", discover ? "sm:grid-cols-2 2xl:grid-cols-3" : "lg:grid-cols-2")}>
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map(({ c, role, pulse }, i) => (
            <motion.div key={c.id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.3, delay: Math.min(i, 8) * 0.03 }}>
              {role ? <ClubRow c={c} role={role} pulse={pulse} /> : <CommunityCard c={c} joinable={discover} pulse={pulse} />}
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      {!shown.length && <p className="rounded-xl border border-line bg-surface px-6 py-8 text-center text-[13px] text-muted">Nothing matches {needle ? <>&ldquo;{q}&rdquo;</> : "that filter"}. <button type="button" onClick={() => { setQ(""); setField(null); }} className="underline underline-offset-4 hover:text-text">Clear filters</button></p>}
    </div>
  );
}

// One of your clubs (redesign 2026-11): a wide row you can scan. Who it is, then a strip of what's
// happening there (this week, what's next, what waits on you), then the one or two things you do.
export function ClubRow({ c, role, pulse }: { c: Community; role: Role; pulse?: Pulse }) {
  const verify = pulse?.verify ?? 0;
  // Clubs redesign (2026-11-30): a compact card in the workspace style. Who it is in one row, then a
  // small ledger of what's happening (this week, next up, what waits on you), then the actions.
  // BRA-84: the same card as a project's (projects/bench-card.tsx): who it is, then its week as a
  // balance in large light type (posts, and for officers what waits on them), what's next, and pills.
  const pill = "relative z-10 inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition";
  const big = "mt-1 text-[2rem] leading-none font-[300] tracking-[-0.045em] tabular-nums";
  const officer = role !== "member";
  return (
    <article className="bench-card group relative flex flex-col rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-start gap-3.5">
        <CommunityBadge id={c.id} name={c.name} logo={c.logo_path} accent={c.accent} size={44} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {/* The name's link covers the whole card; the links and buttons sit above it. */}
            <Link href={`/c/${c.id}`} className="truncate text-[16px] font-medium tracking-[-0.015em] after:absolute after:inset-0 after:rounded-3xl after:content-[''] group-hover:underline">{c.name}</Link>
            {officer && <RoleChip role={role} />}
          </div>
          <MetaLine parts={[membersLabel(c.member_count), c.field, TYPE_LABEL[c.type]]} />
          {pulse?.school && <p className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full bg-[color-mix(in_oklab,var(--ok)_10%,transparent)] px-2 text-[11px] leading-5 font-medium text-ok"><GraduationCap className="size-3 shrink-0" /> <span className="truncate">{pulse.school} club</span></p>}
          {pulse?.sponsor && <p className="mt-1.5"><SponsoredChip company={pulse.sponsor} compact /></p>}
        </div>
        {pulse && <MemberFaces faces={pulse.faces} ids={pulse.ids} total={c.member_count} size={26} className="hidden shrink-0 sm:flex" />}
      </div>
      {(c.tagline || c.about) && <p className="mt-3 line-clamp-2 text-[14px] leading-relaxed text-text-2">{c.tagline || c.about}</p>}

      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <dl className="flex items-end gap-7">
          <div>
            <dt className="text-[12px] text-muted">Posts this week</dt>
            <dd className={cn(big, pulse?.week ? "text-text" : "text-faint")}>{pulse?.week ?? 0}</dd>
          </div>
          {officer && (
            <div>
              <dt className="text-[12px] text-muted">To verify</dt>
              <dd className={cn(big, verify ? "text-wait" : "text-faint")}>{verify}</dd>
            </div>
          )}
        </dl>
        <p className="min-w-0 max-w-full text-[12.5px] text-muted sm:text-right">
          <span className="block text-[12px]">Next up</span>
          {pulse?.next
            ? <Link href={`/events/${pulse.next.id}`} className="relative z-10 mt-0.5 block truncate font-medium text-text hover:underline">{pulse.next.title} <span className="font-normal text-faint">· {pulse.next.when}</span></Link>
            : <span className="mt-0.5 block text-text-2">Nothing scheduled</span>}
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {verify > 0 && <Link href={`/c/${c.id}/manage?tab=verify`} className={cn(pill, "btn-ink")}><ShieldCheck className="size-4" /> {verify} to verify</Link>}
        <Link href={`/c/${c.id}?tab=events`} className={cn(pill, "border border-line hover:border-line-strong hover:bg-hover")}><CalendarDays className="size-4" /> Events</Link>
        {officer && <Link href={`/c/${c.id}/manage`} className={cn(pill, "text-text-2 hover:bg-hover hover:text-text")}><Settings2 className="size-4" /> Manage</Link>}
      </div>
    </article>
  );
}

// A club you could join: its cover, who it is in two lines, and Join right on the card.
export function CommunityCard({ c, role, joinable, pulse }: { c: Community; role?: Role; joinable: boolean; pulse?: Pulse }) {
  // No cover strip (Clubs redesign, 2026-11-30): the club's badge and name lead, like everywhere else.
  return (
    <article className="bench-card group relative flex h-full flex-col rounded-3xl border border-line bg-surface p-5">
      <div className="flex items-start gap-3">
        <CommunityBadge id={c.id} name={c.name} logo={c.logo_path} accent={c.accent} size={36} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link href={`/c/${c.id}`} className="truncate text-[14.5px] font-semibold after:absolute after:inset-0 after:rounded-3xl after:content-[''] group-hover:underline">{c.name}</Link>
            {role && role !== "member" && <RoleChip role={role} />}
          </div>
          <MetaLine parts={[membersLabel(c.member_count), PRIVACY_LABEL[c.privacy], c.field]} />
        </div>
        {pulse && pulse.week > 0 && <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-medium text-text-2 tabular-nums"><Flame className="size-3" /> {pulse.week} this week</span>}
      </div>
      {pulse?.school && <p className="mt-2 inline-flex max-w-full items-center gap-1 self-start rounded-md bg-[color-mix(in_oklab,var(--ok)_10%,transparent)] px-1.5 text-[11px] leading-5 font-medium text-ok"><GraduationCap className="size-3 shrink-0" /> <span className="truncate">{pulse.school} club</span></p>}
      {pulse?.sponsor && <p className="mt-2 self-start"><SponsoredChip company={pulse.sponsor} compact /></p>}
      <p className="mt-2 line-clamp-2 flex-1 text-[13.5px] text-text-2">{c.tagline || c.about}</p>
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
      <span className="relative inline-flex h-8 items-center gap-1.5 rounded-md bg-[color-mix(in_oklab,var(--ok)_14%,transparent)] px-3 text-[13px] font-medium text-ok">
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
        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-text px-3 text-[13px] font-medium text-surface transition active:scale-95 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" />} {c.privacy === "public" ? "Join" : "Ask to join"}
      </button>
      {msg && <span role="alert" className="text-xs text-danger">{msg}</span>}
    </span>
  );
}
