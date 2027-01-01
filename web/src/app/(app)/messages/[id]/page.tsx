import { picturesOfResults } from "@/lib/pictures";
import { avatarSrc } from "@/lib/media";
import type { Reaction } from "@/components/chat/message-tools";
import { dbFeatures } from "@/lib/db-features";
import type { Metadata } from "next";
import { ArrowLeft, BadgeCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/app/page-ui";
import { btnCls } from "@/components/app/workspace";
import { cn } from "@/lib/forge";
import { Avatar } from "@/components/ui";
import { OnlineLabel, WithPresence } from "@/components/presence/presence";
import { IntroCard } from "@/components/intros/intro-card";
import { requestTime } from "@/lib/forge";
import { moveFor, type Intro } from "@/lib/intros";
import { getViewer } from "@/lib/supabase/server";
import { Composer, DeleteChat, MarkRead, RequestBar, ThreadScroll, type Msg } from "./thread-client";

export const metadata: Metadata = { title: "Conversation" };

export default function ThreadPage({ params }: PageProps<"/messages/[id]">) {
  return (
    <Suspense fallback={<div data-thread className="contents"><Skeleton className="m-4 h-full" /></div>}>
      <Thread params={params} />
    </Suspense>
  );
}

async function Thread({ params }: { params: PageProps<"/messages/[id]">["params"] }) {
  const { id } = await params;
  const { supabase, user, profile } = await getViewer();
  if (!user) redirect("/login");
  const me = user.id;
  const { data: conv } = await supabase.from("conversations").select("*").eq("id", id).maybeSingle();
  if (!conv)
    return <div className="grid h-full place-items-center p-8 text-center text-sm text-muted">This conversation isn&apos;t available.<Link href="/messages" className="mt-3 underline">Back to messages</Link></div>;

  const otherId = conv.user_a === me ? conv.user_b : conv.user_a;
  const other = (conv.people?.[otherId] ?? {}) as { firstName?: string; lastName?: string; headline?: string };
  const name = `${other.firstName ?? ""} ${other.lastName ?? ""}`.trim() || "Brazework member";
  const { data: op } = await supabase.from("profiles").select("avatar_path").eq("id", otherId).maybeSingle();
  const otherPic = avatarSrc(op as { avatar_path?: string | null } | null);
  const requestToMe = conv.status === "request" && conv.started_by !== me;
  const requestFromMe = conv.status === "request" && conv.started_by === me;

  // Replies and reactions exist once supabase/chat-extras.sql has run.
  const extras = (await dbFeatures()).chatExtras;
  // A chat you deleted (supabase/chat-delete.sql) shows only what came after; none before that step.
  const { data: mine } = await supabase.from("conversation_reads").select("cleared_at").eq("conversation_id", id).eq("user_id", me).maybeSingle();
  const cleared = (mine as { cleared_at?: string | null } | null)?.cleared_at ?? null;
  let q = supabase.from("messages").select(extras ? "id, sender_id, body, created_at, reply_to" : "id, sender_id, body, created_at").eq("conversation_id", id);
  if (cleared) q = q.gt("created_at", cleared);
  // The newest 300, oldest first on screen (ascending with a limit kept the first 300 ever sent, so a
  // long conversation stopped showing new messages; group chats already read it this way).
  const { data } = await q.order("created_at", { ascending: false }).limit(300);
  const msgs = ((data ?? []) as unknown as Msg[]).reverse();
  const { data: rxRows } = extras && msgs.length ? await supabase.from("message_reactions").select("message_id, user_id, emoji").in("message_id", msgs.map((m) => m.id)) : { data: [] };
  // The introduction that opened this chat, while it still has somewhere to go.
  const intro = (await dbFeatures()).intros ? ((await supabase.rpc("my_intros")).data as Intro[] | null)?.find((i) => i.conversation_id === id && i.state === "yes") : undefined;
  const iSent = msgs.some((m) => m.sender_id === me);

  return (
    <div data-thread className="contents">
      {/* Read receipts stay private: marking read never tells the sender, and requests aren't marked until accepted. */}
      {!requestToMe && <MarkRead cid={id} />}
      <header className="flex min-h-14 items-center gap-3 border-b border-line px-4 py-2">
        <Link href="/messages" aria-label="Back to messages" className="grid size-9 place-items-center rounded-full text-muted hover:bg-hover hover:text-text md:hidden"><ArrowLeft className="size-4" /></Link>
        <Link href={`/u/${otherId}`} className="flex min-w-0 items-center gap-3">
          <WithPresence id={otherId} dot="size-2.5"><Avatar first={other.firstName ?? ""} last={other.lastName ?? ""} size={32} src={otherPic} /></WithPresence>
          <div className="min-w-0">
            <div className="flex items-center gap-2"><span className="truncate text-sm font-medium hover:underline">{name}</span><OnlineLabel id={otherId} /></div>
            {other.headline && <div className="truncate text-xs text-faint">{other.headline}</div>}
          </div>
        </Link>
        {/* Their Record, one click from the conversation: the three places link to each other. */}
        <Link href={`/u/${otherId}`} className={cn(btnCls, "hidden sm:ml-auto sm:inline-flex")}><BadgeCheck /> Record</Link>
        <DeleteChat cid={id} name={name} />
      </header>
      {intro && <IntroCard i={intro} move={moveFor(intro, requestTime())} inChat pic={(await picturesOfResults(supabase, [intro.results[0]?.id]))[intro.results[0]?.id ?? ""]?.[0]} />}
      {requestToMe && <RequestBar cid={id} firstName={other.firstName ?? ""} />}
      <ThreadScroll msgs={msgs} me={me} cid={id} otherName={other.firstName ?? ""} reactions={(rxRows ?? []) as Reaction[]} extras={extras && !requestToMe} myName={profile?.first_name || "You"} />
      {requestToMe ? (
        <p className="border-t border-line px-4 py-3 text-center text-xs text-muted">Accept to reply. They won&apos;t know you&apos;ve read it until you do.</p>
      ) : requestFromMe && iSent ? (
        <p className="border-t border-line px-4 py-3 text-center text-xs text-muted">Request sent. You can send more once {other.firstName || "they"} accepts.</p>
      ) : (
        <Composer cid={id} placeholder={requestFromMe ? `Introduce yourself to ${other.firstName || "them"}` : "Write a message"} />
      )}
    </div>
  );
}
