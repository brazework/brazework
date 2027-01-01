import type { Metadata } from "next";
import { Bell } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LiveRefresh } from "@/components/app/live-refresh";
import { EmptyState, PageHeader, Skeleton } from "@/components/app/page-ui";
import { timeAgo } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { describe, group, type N } from "./describe";
import { ClearButton, MarkRead } from "./notification-client";
import "./notifications.css";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <div className="nt">
      <LiveRefresh tables={["notifications"]} />
      <Suspense fallback={<><PageHeader title="Notifications" /><Skeleton className="mt-6 h-96" /></>}>
        <Notifications />
      </Suspense>
    </div>
  );
}

async function Notifications() {
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login");
  const { data } = await supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  const list = (data ?? []) as N[];
  const groups = group(list).flatMap((g) => { const d = describe(g.items); return d ? [{ ...g, d }] : []; });
  const unread = groups.reduce((n, g) => n + g.items.filter((x) => !x.read).length, 0);
  const anyUnread = list.some((n) => !n.read);

  return (
    <>
      <header className="nt-top"><h1>Notifications</h1><p>{unread ? `${unread} new` : "You're all caught up"}</p></header>
      {/* Opening the page marks everything read; what was new stays highlighted until you leave. */}
      {anyUnread && <MarkRead />}
      <div className="mt-6">
        {!groups.length ? (
          <EmptyState icon={<Bell className="size-5" />} title="No notifications yet" body="Likes, comments, follows and requests show up here. Posting what you're building is the fastest way to get some." action={<Link href="/feed#composer" className="text-sm underline underline-offset-4">Post an update</Link>} />
        ) : (
          // What's new first, then the rest. What was new stays there until you leave.
          [["New", groups.filter((g) => g.items.some((n) => !n.read))], ["Earlier", groups.filter((g) => g.items.every((n) => n.read))]].map(([title, some]) => (some as typeof groups).length > 0 && (
            <section key={title as string} aria-label={title as string} data-new={title === "New" || undefined}>
              <h2>{title as string}</h2>
              <ul>
                {(some as typeof groups).map((g) => {
                  const d = g.d, Icon = d.icon;
                  return (
                    <li key={g.key} className="group">
                      <span className="nt-i"><Icon aria-hidden="true" /></span>
                      <Link href={d.href}>
                        <p>{d.text}</p>
                        {d.quote && <q>{d.quote}</q>}
                        <small>{timeAgo(g.items[0].created_at)}{d.cta && <> · <b>{d.cta}</b></>}</small>
                      </Link>
                      <ClearButton ids={g.items.map((n) => n.id)} />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </>
  );
}
