import type { Metadata } from "next";
import { Pin } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, Skeleton } from "@/components/app/page-ui";
import { Avatar } from "@/components/ui";
import { rank } from "@/lib/communities";
import { timeAgo } from "@/lib/forge";
import { loadCommunity } from "../../../data";
import { PinButton, RemoveButton, ReplyForm } from "../../course-client";

// One discussion in a course (supabase/courses-c.sql): the question, the class's replies, a reply box.
// Staff pin it; the author or staff remove it or a reply.
export const metadata: Metadata = { title: "Discussion" };

type Person = { first_name: string; last_name: string };
const one = <T,>(x: T | T[] | null): T | null => (Array.isArray(x) ? x[0] ?? null : x);

export default function ThreadPage({ params }: PageProps<"/c/[id]/course/d/[tid]">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<><Skeleton className="h-24" /><Skeleton className="mt-6 h-64" /></>}>
        <Thread params={params} />
      </Suspense>
    </div>
  );
}

const paras = (text: string) => text.split(/\n{2,}/).map((p, k) => <p key={k} className="whitespace-pre-line">{p}</p>);

async function Thread({ params }: { params: PageProps<"/c/[id]/course/d/[tid]">["params"] }) {
  const { id, tid } = await params;
  const { supabase, user, community: c, me } = await loadCommunity(id);
  if (!c || c.type !== "class") notFound();
  if (!me) redirect(`/c/${id}`);
  const staff = rank(me.role) >= 3;
  const [th, rp] = await Promise.all([
    supabase.from("course_threads").select("id, title, body, pinned, created_at, author_id, author:profiles!course_threads_author_id_fkey(first_name, last_name)").eq("id", tid).eq("community_id", id).maybeSingle(),
    supabase.from("course_replies").select("id, body, created_at, author_id, author:profiles!course_replies_author_id_fkey(first_name, last_name)").eq("thread_id", tid).order("created_at").limit(500),
  ]);
  if (!th.data) notFound();
  const t = th.data as unknown as { id: string; title: string; body: string; pinned: boolean; created_at: string; author_id: string; author: Person | Person[] | null };
  const replies = (rp.data ?? []) as unknown as { id: string; body: string; created_at: string; author_id: string; author: Person | Person[] | null }[];
  const a = one(t.author);
  return (
    <>
      <PageHeader title={t.title} back={{ href: `/c/${id}/course?tab=discussions`, label: c.course ? `${c.course} discussions` : "Discussions" }}
        actions={(staff || t.author_id === user.id) ? <span className="flex items-center gap-1">{staff && <PinButton cid={id} tid={tid} pinned={t.pinned} />}<RemoveButton table="course_threads" id={tid} cid={id} what="this discussion and its replies" after={`/c/${id}/course?tab=discussions`} /></span> : undefined} />
      <article className="glass-card mt-5 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <Avatar first={a?.first_name ?? ""} last={a?.last_name ?? ""} size={32} />
          <p suppressHydrationWarning className="text-sm"><span className="font-medium">{a ? `${a.first_name} ${a.last_name}`.trim() : "A member"}</span><span className="text-muted"> · {timeAgo(t.created_at)}</span>{t.pinned && <span className="ml-2 inline-flex items-center gap-1 text-xs text-muted"><Pin className="size-3" /> Pinned</span>}</p>
        </div>
        <div className="mt-3 flex flex-col gap-2 text-[15px] leading-relaxed text-text-2">{paras(t.body)}</div>
      </article>
      <section aria-label="Replies" className="mt-4 flex flex-col gap-3">
        <h2 className="text-sm font-semibold">{replies.length} {replies.length === 1 ? "reply" : "replies"}</h2>
        {replies.map((r) => {
          const ra = one(r.author);
          return (
            <article key={r.id} className="glass-card rounded-2xl p-4">
              <div className="flex items-center gap-3">
                <Avatar first={ra?.first_name ?? ""} last={ra?.last_name ?? ""} size={28} />
                <p suppressHydrationWarning className="min-w-0 flex-1 text-sm"><span className="font-medium">{ra ? `${ra.first_name} ${ra.last_name}`.trim() : "A member"}</span><span className="text-muted"> · {timeAgo(r.created_at)}</span></p>
                {(staff || r.author_id === user.id) && <RemoveButton table="course_replies" id={r.id} cid={id} what="this reply" />}
              </div>
              <div className="mt-2 flex flex-col gap-2 text-sm leading-relaxed text-text-2">{paras(r.body)}</div>
            </article>
          );
        })}
        <ReplyForm cid={id} tid={tid} />
      </section>
    </>
  );
}
