"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ChevronDown, Hash, Search, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui";
import { WithPresence } from "@/components/presence/presence";
import { cn, timeAgo } from "@/lib/forge";
import type { Conv, GroupChat } from "./data";
import { nestGroups } from "@/lib/group-nesting";
import { CommunityBadge } from "../communities/_components/badge";

// Two panes on desktop; on phones the list shows until a thread page (marked data-thread) is open.
// Pure CSS (:has), so the layout needs no runtime URL read and still prerenders.
// Its group is named "pane", not "msg": each message bubble is a group/msg, and Tailwind matches any
// hovered ancestor of that name, so hovering anywhere in Chats showed every message's toolbar at once.
export function PaneSwitch({ list, children }: { list: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="group/pane grid h-[calc(100dvh-12rem)] min-h-[420px] grid-cols-1 overflow-hidden ch-pane md:h-[calc(100dvh-11.5rem)] md:grid-cols-[320px_1fr] 2xl:grid-cols-[360px_1fr]">
      <aside className="flex min-h-0 flex-col border-line group-has-[[data-thread]]/pane:hidden md:flex! md:border-r">{list}</aside>
      <section className="hidden min-h-0 flex-col group-has-[[data-thread]]/pane:flex md:flex">{children}</section>
    </div>
  );
}

const isRequestToMe = (c: Conv) => c.status === "request" && !c.startedByMe;

const KIND_ICON = { club: Users, event: CalendarDays, team: Hash } as const;

export function ConvList({ convs, requestsOn, groups = null }: { convs: Conv[]; requestsOn: boolean; groups?: GroupChat[] | null }) {
  const path = usePathname();
  const params = useSearchParams();
  const inGroup = path.startsWith("/messages/g/");
  const activeGroup = inGroup ? decodeURIComponent(path.split("/")[3] ?? "") : "";
  const activeId = path.startsWith("/messages/") ? decodeURIComponent(path.split("/")[2] ?? "") : "";
  // The list lives in the layout, which a move between threads doesn't reload: a conversation you just
  // opened from someone's profile ("Message") wasn't in it until you sent something. Read it again, once.
  const router = useRouter();
  const refreshedFor = useRef("");
  const missing = !inGroup && !!activeId && activeId !== "new" && !convs.some((c) => c.id === activeId);
  useEffect(() => {
    if (!missing || refreshedFor.current === activeId) return;
    refreshedFor.current = activeId;
    router.refresh();
  }, [missing, activeId, router]);
  const requests = convs.filter(isRequestToMe);
  // With the request inbox off, requests stay in the Inbox, marked "Not connected".
  const inbox = requestsOn ? convs.filter((c) => !isRequestToMe(c)) : convs;
  const unread = inbox.filter((c) => c.unread);
  const startTab = groups && (inGroup || params.get("tab") === "groups") ? "groups" : activeId && requestsOn && requests.some((c) => c.id === activeId) ? "requests" : "inbox";
  const [tab, setTab] = useState<"inbox" | "groups" | "unread" | "requests">(startTab);
  const [q, setQ] = useState("");
  // Which clubs you opened or closed in the Groups list (FIX-248); otherwise a club is open while you're in one of its chats.
  const [openClubs, setOpenClubs] = useState<string[]>([]);
  const [closedClubs, setClosedClubs] = useState<string[]>([]);
  const needle = q.trim().toLowerCase();
  const shown = (tab === "requests" ? requests : tab === "unread" ? unread : inbox).filter((c) => !needle || `${c.other.firstName} ${c.other.lastName} ${c.lastBody}`.toLowerCase().includes(needle));
  const shownGroups = (groups ?? []).filter((g) => !needle || `${g.title} ${g.subtitle} ${g.lastBody}`.toLowerCase().includes(needle));
  const tabs = [
    ["inbox", "Inbox", unread.length],
    ...(groups ? [["groups", "Groups", groups.filter((g) => g.unread).length] as const] : []),
    ["unread", "Unread", 0],
    ...(requestsOn ? [["requests", "Requests", requests.length] as const] : []),
  ] as const;

  return (
    <>
      <div className="border-b border-line p-3">
        {/* The place bar names the page on wide screens; a phone shows the title here. */}
        <h1 className="mb-2.5 px-1 text-[0.9375rem] font-semibold tracking-[-0.01em] md:sr-only">Chats</h1>
        <div role="tablist" aria-label="Conversations" className="flex gap-0.5 rounded-full border border-line bg-surface-2/60 p-0.5">
          {tabs.map(([id, label, n]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cn("inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-2 text-[max(12px,0.8125rem)] transition", tab === id ? "bg-surface font-medium text-text shadow-[inset_0_1px_0_var(--raised-top),0_0_0_1px_var(--border),0_1px_3px_rgb(15_16_18/0.1)]" : "text-muted hover:text-text")}>
              {label}
              {n > 0 && <span className="rounded-full bg-text px-1.5 font-mono text-[10px] leading-4 text-surface tabular-nums">{n}</span>}
            </button>
          ))}
        </div>
        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" />
          <label htmlFor="conv-q" className="sr-only">Search messages</label>
          <input id="conv-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people and messages" style={{ outline: "none" }} className="h-11 w-full rounded-lg border border-line bg-surface pr-9 pl-9 text-[max(13px,0.9062rem)] placeholder:text-faint focus:border-line-strong" />
          {q && <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-faint hover:text-text"><X className="size-3.5" /></button>}
        </div>
      </div>
      {tab === "requests" && <p className="border-b border-line px-4 py-3 text-xs text-muted">People you&apos;re not connected with land here first. They can&apos;t see that you&apos;ve read their message until you accept.</p>}
      {tab === "groups" ? (
        <ul className="min-h-0 flex-1 overflow-y-auto p-2">
          {/* One row per club (FIX-248): its team chats fold under it, closed until you open them or
              you're in one; a search that matches a team opens its club. */}
          {nestGroups(shownGroups).map(({ chat: g, teams, teamUnread }) => {
            const Icon = KIND_ICON[g.kind];
            const inside = g.id === activeGroup || teams.some((t) => t.id === activeGroup);
            const open = teams.length > 0 && (inside || !!needle || openClubs.includes(g.id)) && !closedClubs.includes(g.id);
            const toggle = () => {
              if (open) { setClosedClubs((c) => [...c, g.id]); setOpenClubs((c) => c.filter((x) => x !== g.id)); }
              else { setOpenClubs((c) => [...c, g.id]); setClosedClubs((c) => c.filter((x) => x !== g.id)); }
            };
            return (
              <li key={g.id}>
                <div className="relative">
                  <Link href={`/messages/g/${g.id}`} aria-current={g.id === activeGroup ? "page" : undefined} className={cn("flex gap-3 rounded-2xl px-3 py-3 transition hover:bg-hover/70", g.id === activeGroup && "bg-raised", teams.length > 0 && "pr-11")}>
                    {g.logo ? <CommunityBadge id={g.community_id ?? g.id} name={g.title} size={44} logo={g.logo} /> : <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-text-2"><Icon className="size-4" /></span>}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className={cn("truncate text-[0.9688rem]", g.unread || (!open && teamUnread) ? "font-semibold" : "font-medium")}>{g.title}</span>
                        {g.lastAt && <span suppressHydrationWarning className="shrink-0 text-[max(12px,0.8125rem)] text-muted">{timeAgo(g.lastAt)}</span>}
                      </div>
                      <p className={cn("truncate text-[max(13px,0.875rem)]", g.unread ? "text-text" : "text-muted")}>
                        {g.lastBody ? <>{g.lastFromMe ? "You" : g.lastSenderName || "Someone"}: {g.lastBody}</> : <span className="text-faint">{g.subtitle} · say hello</span>}
                      </p>
                    </div>
                    {(g.unread || (!open && teamUnread)) && <span className="mt-2 size-1.5 shrink-0 rounded-full bg-text" aria-label={g.unread ? "Unread" : "Unread in a team chat"} />}
                  </Link>
                  {teams.length > 0 && (
                    <button type="button" onClick={toggle} aria-expanded={open} aria-controls={`teams-${g.id}`} aria-label={`${open ? "Hide" : "Show"} ${g.title}'s ${teams.length} team chat${teams.length === 1 ? "" : "s"}`}
                      className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-faint transition hover:bg-hover hover:text-text">
                      <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
                    </button>
                  )}
                </div>
                {open && (
                  <ul id={`teams-${g.id}`} aria-label={`${g.title} team chats`} className="mb-1 ml-8 border-l border-line pl-2">
                    {teams.map((t) => (
                      <li key={t.id}>
                        <Link href={`/messages/g/${t.id}`} aria-current={t.id === activeGroup ? "page" : undefined} className={cn("flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[max(12px,0.8125rem)] transition hover:bg-hover/70", t.id === activeGroup && "bg-raised")}>
                          <Hash className="size-3.5 shrink-0 text-muted" />
                          <span className={cn("min-w-0 flex-1 truncate", t.unread ? "font-semibold" : "text-text-2")}>{t.title}</span>
                          {t.lastAt && <span suppressHydrationWarning className="shrink-0 text-[max(12px,0.8125rem)] text-muted">{timeAgo(t.lastAt)}</span>}
                          {t.unread && <span className="size-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
          {!shownGroups.length && <li className="p-6 text-sm text-muted">{needle ? <>Nothing matches &ldquo;{q}&rdquo;.</> : "Join a club or RSVP to an event and its chat shows up here."}</li>}
        </ul>
      ) : (
      <ul className="min-h-0 flex-1 overflow-y-auto p-2">
        {shown.map((c) => (
          <li key={c.id}>
            <Link href={`/messages/${c.id}`} aria-current={c.id === activeId ? "page" : undefined} className={cn("flex gap-3 rounded-2xl px-3 py-3 transition hover:bg-hover/70", c.id === activeId && "bg-raised")}>
              <WithPresence id={c.other.id} className="self-start"><Avatar first={c.other.firstName} last={c.other.lastName} size={44} src={c.other.avatar} /></WithPresence>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className={cn("truncate text-[0.9688rem]", c.unread ? "font-semibold" : "font-medium")}>{`${c.other.firstName} ${c.other.lastName}`.trim() || "Brazework member"}</span>
                  {c.lastAt && <span suppressHydrationWarning className="shrink-0 text-[max(12px,0.8125rem)] text-muted">{timeAgo(c.lastAt)}</span>}
                </div>
                <p className={cn("truncate text-[max(13px,0.875rem)]", c.unread ? "text-text" : "text-muted")}>
                  {c.status === "request" && c.startedByMe && <span className="text-faint">Request sent · </span>}
                  {isRequestToMe(c) && !requestsOn && <span className="text-faint">Not connected · </span>}
                  {c.lastFromMe && "You: "}
                  {c.lastBody || "No messages yet"}
                </p>
              </div>
              {c.unread && <span className="mt-2 size-1.5 shrink-0 rounded-full bg-text" aria-label="Unread" />}
            </Link>
          </li>
        ))}
        {!shown.length && (
          <li className="p-6 text-sm text-muted">
            {needle ? <>Nothing matches &ldquo;{q}&rdquo;.</> : tab === "requests" ? "No message requests. You're all caught up." : tab === "unread" ? "No unread messages." : (
              // The first conversation needs a person: point at where people are.
              <>
                No conversations yet. Message someone from their profile, or find people in your field and your clubs.
                <span className="mt-3 flex flex-wrap gap-2">
                  <Link href="/network?tab=suggested" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-sm font-medium text-on-accent"><Users className="size-4" /> Find people</Link>
                  <Link href="/communities" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3.5 text-sm font-medium text-text transition hover:bg-hover">Your clubs</Link>
                </span>
              </>
            )}
          </li>
        )}
      </ul>
      )}
    </>
  );
}
