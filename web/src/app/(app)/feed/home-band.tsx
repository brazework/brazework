import { ArrowRight, BadgeCheck, Eye, Flame } from "lucide-react";
import { dbFeatures } from "@/lib/db-features";
import { requestTime, cn } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { loadLoop } from "@/lib/week-load";
import { ComposeLink } from "./compose-link";
import { pageTitleCls } from "@/components/app/page-ui";

// The top of Home: the first thing anyone sees after signing in.
// Sleek pass (2026-11-30, Linear/Mercury restraint with Brazework's copper as the one warm accent):
// one quiet panel that says what Brazework is in one line, where your record stands, and the one
// thing most worth doing now. The tiles for Projects, Clubs, Record and Torch went: the sidebar has
// them, one click away. The streak and who looked are also in the rail's This week card on wide
// screens, so here they show only where the rail doesn't.
// `quiet`: no button, when the box right under the band already asks for the first project.
export async function HomeBand({ first, quiet = false }: { first: string; quiet?: boolean }) {
  const { supabase, user, profile } = await getViewer();
  if (!user) return null;
  const now = requestTime();
  const f = await dbFeatures();
  const professional = profile?.account_type === "professional";
  const [loop, waiting, school] = await Promise.all([
    loadLoop(supabase, user.id, now, professional),
    f.milestones ? supabase.from("milestones").select("id", { count: "exact", head: true }).eq("owner_id", user.id).in("status", ["pending", "disputed"]) : Promise.resolve({ count: 0 }),
    supabase.rpc("my_school"),
  ]);
  const s = school.data as { domain?: string; school?: string } | null;
  const schoolName = s?.domain ? s.school || s.domain : "";
  const nWaiting = waiting.count ?? 0;
  const { goal, streak, viewers, verified } = loop;
  // The one thing to do: the weekly goal, or (when it's done) logging the next thing.
  // (The goal's text is already an instruction: "Verify 2 milestones for your club", "Add what you're building".)
  const cta = goal.done ? { text: "Log what you built", href: "/feed#composer" } : { text: goal.text, href: goal.href };

  const stats = [
    { icon: BadgeCheck, label: "verified", value: verified, tone: "text-ok", wide: true },
    { icon: null, label: "waiting", value: nWaiting, tone: "", wide: true },
    { icon: Flame, label: "week streak", value: streak.weeks, tone: "text-[var(--brand)]", wide: false },
    { icon: Eye, label: "looked this week", value: viewers?.total ?? 0, tone: "text-muted", wide: false },
  ];

  return (
    <section aria-label="Where you stand" className="home-glass rounded-2xl">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-6 sm:p-6">
        <div className="min-w-0">
          {/* Brazework's mark: a small copper bead, the brand's one warm note on Home. */}
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--brand)]" />
            {schoolName || (professional ? "Your record" : "Your work")}
          </p>
          <h1 className={cn(pageTitleCls, "mt-1.5")}>Welcome back, {first}</h1>
          {/* What Brazework does, in one line, every time: the point of everything below. */}
          <p className="mt-1 text-[13px] text-text-2">What you build, signed by the people who saw it.</p>
          <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]">
            {stats.map((x) => (
              <div key={x.label} className={cn("flex items-center gap-1.5", !x.wide && "xl:hidden")}>
                {x.icon ? <x.icon className={`size-3.5 ${x.tone}`} aria-hidden="true" /> : <span aria-hidden="true" className="block size-3 rounded-full border-[1.5px] border-dashed border-wait" />}
                <dd className="font-semibold text-text tabular-nums">{x.value}</dd>
                <dt className="text-muted">{x.label}</dt>
              </div>
            ))}
          </dl>
        </div>
        {!quiet && <ComposeLink href={cta.href} className="inline-flex h-9 max-w-full shrink-0 items-center gap-1.5 self-start rounded-lg bg-text px-3.5 text-[13px] font-medium text-bg transition hover:opacity-90 active:scale-[0.98] sm:self-auto">
          <span className="truncate">{cta.text}</span> <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
        </ComposeLink>}
      </div>
    </section>
  );
}
