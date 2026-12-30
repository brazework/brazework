import Link from "next/link";
import { Avatar } from "@/components/ui";
import { dbFeatures } from "@/lib/db-features";
import { requestTime } from "@/lib/forge";
import { avatarSrc } from "@/lib/media";
import { getViewer } from "@/lib/supabase/server";

// Happening on Brazework (2026-11-30, "make Home more lively"): the faces of people who shared work
// lately, each a link to their record, and what they're posting about. Home felt empty on a laptop
// screen, where the rail (streak, trending, events) is hidden; this strip shows at every width, and
// the topics only where the rail doesn't already show them. Public posts only (row-level security
// decides what you can see); you're left out of your own row.
const DAYS = 30;
const FACES = 8;

type Row = { author_id: string; author_first: string; author_last: string; tags: string[] | null };

export async function HomePulse() {
  const { supabase, user } = await getViewer();
  if (!user) return null;
  const since = new Date(requestTime() - DAYS * 864e5).toISOString();
  const { data } = await supabase.from("posts").select("author_id, author_first, author_last, tags").is("community_id", null).gt("created_at", since).order("created_at", { ascending: false }).limit(200);
  const rows = (data ?? []) as Row[];
  const people = new Map<string, { first: string; last: string; n: number }>();
  const topics = new Map<string, number>();
  for (const r of rows) {
    for (const t of r.tags ?? []) topics.set(t, (topics.get(t) ?? 0) + 1);
    if (r.author_id === user.id) continue;
    const p = people.get(r.author_id);
    if (p) p.n++; else people.set(r.author_id, { first: r.author_first, last: r.author_last, n: 1 });
  }
  const faces = [...people.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, FACES);
  const tags = [...topics.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (!faces.length && !tags.length) return null;
  // Their pictures, where they have one (one small read, your own access).
  const { media } = await dbFeatures();
  const { data: pics } = faces.length && media ? await supabase.from("profiles").select("id, avatar_path").in("id", faces.map(([id]) => id)) : { data: [] };
  const pic = new Map(((pics ?? []) as { id: string; avatar_path: string | null }[]).map((p) => [p.id, avatarSrc(p)]));
  const names = faces.slice(0, 2).map(([, p]) => p.first).filter(Boolean);
  const more = faces.length - names.length;

  return (
    <section aria-label="Happening on Brazework" className={`feed-card rounded-2xl px-4 py-3 feed-sheet max-sm:px-5 ${faces.length ? "" : "xl:hidden"}`}>
      {faces.length > 0 && (
        <div className="flex items-center gap-3">
          <div className="flex shrink-0 -space-x-2">
            {faces.map(([id, p]) => (
              <Link key={id} href={`/u/${id}`} prefetch={false} title={`${p.first} ${p.last}`.trim()} className="rounded-full ring-2 ring-[var(--surface)] transition hover:z-10 hover:ring-[var(--border-strong)]">
                <Avatar first={p.first} last={p.last} size={28} src={pic.get(id) ?? null} />
              </Link>
            ))}
          </div>
          <p className="min-w-0 text-[13px] text-text-2">
            <span className="font-medium text-text">{names.join(", ")}{more > 0 ? ` and ${more} ${more === 1 ? "other" : "others"}` : ""}</span>{" "}
            shared work this month
          </p>
          <Link href="/communities/feed?tab=latest" className="ml-auto hidden shrink-0 text-xs text-muted underline-offset-4 transition hover:text-text hover:underline sm:inline">See it all</Link>
        </div>
      )}
      {tags.length > 0 && (
        <div className={`flex flex-wrap items-center gap-1.5 xl:hidden ${faces.length ? "mt-2.5 border-t border-line pt-2.5" : ""}`}>
          <span className="mr-1 text-xs text-muted">Trending</span>
          {tags.map(([t, n]) => (
            <Link key={t} href={`/communities/feed?tab=latest&tag=${encodeURIComponent(t)}`} className="rounded-full border border-line px-2.5 py-0.5 text-xs text-text-2 transition hover:border-line-strong hover:text-text">
              #{t} <span className="text-faint tabular-nums">{n}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
