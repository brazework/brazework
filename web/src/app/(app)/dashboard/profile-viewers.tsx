import Link from "next/link";
import { Avatar } from "@/components/ui";
import { avatarSrc } from "@/lib/media";
import type { createClient } from "@/lib/supabase/server";

type Viewer = {
  id: string;
  first_name: string;
  last_name: string;
  headline: string;
  avatar_path: string | null;
  viewed_at: string;
};

const visitDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export async function ProfileViewers({ supabase, since, period }: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  since: string;
  period: string;
}) {
  const { data, error } = await supabase.rpc("my_named_profile_viewers", { p_since: since });
  if (error || !data) return null;
  const viewers = data as Viewer[];

  return (
    <section aria-labelledby="profile-viewers" className="mt-8 rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="profile-viewers" className="text-base font-semibold tracking-tight">Who viewed your profile <span className="font-normal text-muted">· {period}</span></h2>
        <Link href="/settings#messaging" className="text-xs text-muted underline-offset-4 hover:underline">Viewing privacy</Link>
      </div>
      <p className="mt-1 text-sm text-muted">Up to 20 recent viewers who chose to share their name and photo. Private visits are included in your totals.</p>
      {viewers.length ? (
        <ul className="mt-3 divide-y divide-line">
          {viewers.map((person) => (
            <li key={person.id}>
              <Link href={`/u/${person.id}`} prefetch={false} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-hover">
                <Avatar first={person.first_name} last={person.last_name} src={avatarSrc(person)} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{person.first_name} {person.last_name}</span>
                  {person.headline && <span className="block truncate text-xs text-muted">{person.headline}</span>}
                </span>
                <time className="shrink-0 text-xs text-faint" dateTime={person.viewed_at}>{visitDate.format(new Date(person.viewed_at))}</time>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="mt-4 text-sm text-muted">No one shared their name and photo in this period.</p>}
    </section>
  );
}
