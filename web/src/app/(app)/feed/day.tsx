import Link from "next/link";
import { timeAgo } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { describe, group, type N } from "../notifications/describe";

// Beside Home's feed: what other people did about your work since last time. Nothing in it, nothing shown.

export async function Changed() {
  const { supabase, user } = await getViewer();
  if (!user) return null;
  const { data } = await supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30);
  const rows = group((data ?? []) as N[]).flatMap((g) => { const d = describe(g.items); return d ? [{ ...g, d, fresh: g.items.some((n) => !n.read) }] : []; });
  if (!rows.length) return null;
  const fresh = rows.filter((r) => r.fresh).length;
  return (
    <section aria-labelledby="home-changed" className="dy">
      <div className="dy-head"><h2 id="home-changed">{fresh ? "New since you were here" : "Lately"}</h2><Link href="/notifications">See all</Link></div>
      <ul className="dy-list">
        {rows.slice(0, 5).map((g) => { const Icon = g.d.icon; return (
          <li key={g.key} data-fresh={g.fresh || undefined} data-signed={g.items[0].kind === "milestone_verified" || undefined}>
            <span className="dy-icon" aria-hidden="true"><Icon /></span>
            <Link href={g.d.href} prefetch={false}><span className="dy-text">{g.d.text}</span>{g.d.quote && <span className="dy-quote">{g.d.quote}</span>}<span className="dy-when" suppressHydrationWarning>{timeAgo(g.items[0].created_at)}</span></Link>
          </li>); })}
      </ul>
    </section>
  );
}
