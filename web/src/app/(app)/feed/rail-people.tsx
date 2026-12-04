import { MessageSquare, UserPlus } from "lucide-react";
import Link from "next/link";
import { RailCard } from "@/components/app/rail-card";
import { Avatar } from "@/components/ui";
import { avatarSrc } from "@/lib/media";
import { requestTime, timeAgo } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { loadConversations, loadGroups, isRequestToMe } from "../messages/data";
import { FollowButton } from "./follow-button";

// Home's rail, the people half (2026-12-01, Josh: "add messages on the side again" and make Home
// connect people). Messages: your latest chats, one click into each, unread ones marked, so a reply
// never waits for you to open Chats. People to know: builders who share your field or interests,
// with one-click follow, so Home helps you find the people whose signed work you'd want to see.
// (BRA-14 cut a floating message dock and its rail card as a second inbox; this is a short list of
// what's new, and Chats stays the inbox.)

const SHOWN = 4;

type Item = { id: string; href: string; name: string; first: string; last: string; avatar: string | null; body: string; at: string | null; unread: boolean; group: boolean };

export async function RailMessages() {
  const [{ me, convs }, { groups }] = await Promise.all([loadConversations(), loadGroups()]);
  if (!me) return null;
  const items: Item[] = [
    ...convs.filter((c) => !isRequestToMe(c)).map((c) => ({
      id: c.id, href: `/messages/${c.id}`, name: `${c.other.firstName} ${c.other.lastName}`.trim() || "Someone", first: c.other.firstName, last: c.other.lastName,
      avatar: c.other.avatar ?? null, body: `${c.lastFromMe ? "You: " : ""}${c.lastBody}`, at: c.lastAt, unread: c.unread, group: false,
    })),
    ...groups.map((g) => ({
      id: g.id, href: `/messages/g/${encodeURIComponent(g.id)}`, name: g.title, first: g.title, last: "",
      avatar: null, body: g.lastBody ? `${g.lastFromMe ? "You" : g.lastSenderName}: ${g.lastBody}` : g.subtitle, at: g.lastAt, unread: g.unread, group: true,
    })),
  ].sort((a, b) => (Date.parse(b.at ?? "") || 0) - (Date.parse(a.at ?? "") || 0));
  const unread = items.filter((i) => i.unread).length;
  const requests = convs.filter(isRequestToMe).length;
  const shown = items.slice(0, SHOWN);

  return (
    <RailCard id="messages" title="Messages" icon={<MessageSquare />} href="/messages" linkLabel="Open Chats" badge={unread}
      summary={unread ? `${unread} unread` : shown[0] ? `Latest: ${shown[0].name}` : "No messages yet"}>
      {shown.length > 0 ? (
        <ul className="mt-3 flex flex-col">
          {shown.map((m) => (
            <li key={`${m.group ? "g" : "c"}-${m.id}`}>
              <Link href={m.href} className="group flex items-center gap-3 rounded-xl px-1.5 py-2 transition hover:bg-hover">
                <span className="relative shrink-0">
                  <Avatar first={m.first} last={m.last} size={34} src={m.avatar} />
                  {m.unread && <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-accent ring-2 ring-[var(--surface)]" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className={m.unread ? "truncate text-[13px] font-semibold" : "truncate text-[13px] font-medium"}>{m.name}</span>
                    {m.at && <span suppressHydrationWarning className="ml-auto shrink-0 text-[11px] text-faint">{timeAgo(m.at)}</span>}
                  </span>
                  <span className={m.unread ? "block truncate text-xs text-text-2" : "block truncate text-xs text-muted"}>{m.body || "No messages yet"}</span>
                </span>
                {m.unread && <span className="sr-only">Unread</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">No messages yet. <Link href="/network?tab=suggested" className="font-medium text-text hover:underline">Find someone to talk to →</Link></p>
      )}
      {requests > 0 && (
        <Link href="/messages" className="mt-2 flex items-center justify-between rounded-xl border border-dashed border-line px-3 py-2 text-xs text-text-2 transition hover:border-line-strong hover:text-text">
          <span>{requests} message request{requests === 1 ? "" : "s"}</span><span aria-hidden="true">→</span>
        </Link>
      )}
    </RailCard>
  );
}

type P = { id: string; first_name: string; last_name: string; headline: string | null; field: string | null; interests: string[] | null; onboarded: boolean; avatar_path?: string | null };

export async function RailPeople() {
  const { supabase, user, profile } = await getViewer();
  if (!user || !profile) return null;
  const interests: string[] = profile.interests ?? [];
  const field: string = profile.field ?? "";
  if (!interests.length && !field) return null;
  const cols = "id, first_name, last_name, headline, field, interests, onboarded, avatar_path";
  const [byInterest, byField, follows, conns] = await Promise.all([
    interests.length ? supabase.from("profiles").select(cols).overlaps("interests", interests).limit(30) : Promise.resolve({ data: [] as P[] }),
    field ? supabase.from("profiles").select(cols).eq("field", field).limit(15) : Promise.resolve({ data: [] as P[] }),
    supabase.from("follows").select("target, created_at").eq("follower", user.id).limit(500),
    supabase.from("connections").select("users").contains("users", [user.id]).limit(500),
  ]);
  // Someone you followed in the last day stays in the card, marked Following, so a tap shows it worked
  // (and can be undone) instead of the person vanishing when the page refreshes.
  const fresh = requestTime() - 864e5;
  const followRows = (follows.data ?? []) as { target: string; created_at: string | null }[];
  const recent = new Set(followRows.filter((f) => (Date.parse(f.created_at ?? "") || 0) > fresh).map((f) => f.target));
  const skip = new Set<string>([user.id, ...followRows.map((f) => f.target).filter((t) => !recent.has(t)), ...((conns.data ?? []) as { users: string[] }[]).flatMap((c) => c.users ?? [])]);
  const mine = new Set(interests);
  const found = new Map<string, P>();
  for (const p of [...((byInterest.data ?? []) as P[]), ...((byField.data ?? []) as P[])]) found.set(p.id, p);
  const people = [...found.values()]
    .filter((p) => !skip.has(p.id) && p.onboarded)
    .map((p) => ({ ...p, shared: (p.interests ?? []).filter((t) => mine.has(t)) }))
    .sort((a, b) => b.shared.length - a.shared.length || Number(b.field === field) - Number(a.field === field))
    .slice(0, 3);
  if (!people.length) return null;

  return (
    <RailCard id="people" title="People to know" icon={<UserPlus />} href="/network?tab=suggested" summary={`${people.length} in your field`}>
      <ul className="mt-3 flex flex-col gap-1">
        {people.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-xl px-1.5 py-1.5">
            <Link href={`/u/${p.id}`} prefetch={false} className="shrink-0" tabIndex={-1} aria-hidden="true"><Avatar first={p.first_name} last={p.last_name} size={34} src={avatarSrc(p)} /></Link>
            <span className="min-w-0 flex-1">
              <Link href={`/u/${p.id}`} prefetch={false} className="block truncate text-[13px] font-medium hover:underline">{`${p.first_name} ${p.last_name}`.trim()}</Link>
              <span className="block truncate text-xs text-muted">{p.shared.length ? `Into ${p.shared[0]}${p.shared.length > 1 ? ` +${p.shared.length - 1}` : ""}` : p.headline || p.field}</span>
            </span>
            <FollowButton id={p.id} name={p.first_name} following={recent.has(p.id)} />
          </li>
        ))}
      </ul>
    </RailCard>
  );
}
