import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { getViewer } from "@/lib/supabase/server";
import { describe, type N } from "../notifications/describe";

// The top of Home when something happened to your work (2027-01-01, Josh: reasons to come back that come from the work): a
// signature landed, a company asked, someone solved your problem. At most three, newest first, until you've read them. Likes
// and follows stay in Notifications. Nothing new, nothing shown: no streak, no count, nothing made up to pull you back.
const ABOUT_WORK = ["milestone_verified", "match_asked", "match_yes", "match_offered", "intro_times", "intro_set", "challenge_shipped", "comment", "company_view"];

export async function Since() {
  const { supabase, user } = await getViewer();
  if (!user) return null;
  const { data } = await supabase.from("notifications").select("*").eq("user_id", user.id).eq("read", false).in("kind", ABOUT_WORK).order("created_at", { ascending: false }).limit(20);
  const seen = new Set<string>();
  const rows = ((data ?? []) as N[]).flatMap((n) => { const d = describe([n]), at = `${n.kind}:${d?.href}`; if (!d || seen.has(at)) return []; seen.add(at); return [{ n, d }]; }).slice(0, 3);
  if (!rows.length) return null;
  return (
    <section aria-label="New on your work" className="sn">
      {rows.map(({ n, d }) => { const Icon = d.icon; return (
        <Link key={n.id} href={d.href} prefetch={false} data-signed={n.kind === "milestone_verified" || undefined}>
          <Icon aria-hidden="true" /><span>{d.text}{d.quote && <small>{d.quote}</small>}</span><ArrowRight aria-hidden="true" />
        </Link>); })}
    </section>
  );
}
