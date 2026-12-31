import type { Metadata } from "next";
import { BadgeCheck, Building2, GraduationCap, MessageSquare, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";
import { classLine } from "@/lib/sponsor-email";
import { sponsorFollow } from "@/lib/sponsors";
import { EmailSwitch } from "./email-switch";
import { TalkForm } from "./talk-form";

// /sponsor/<token>: a capstone sponsor follows the team they sponsor, with no account
// (supabase/capstone-sponsors.sql, Linear BRA-32). The link, emailed to the sponsor's address, is the
// way in: the project, its class, the team, and each milestone as it stands (waiting or signed, and by
// whom). Never evidence, details or files. Signing happens from the link in each milestone's email
// (/vouch/<token>). The URL is a secret: never indexed, never sent on as a referrer.
export const metadata: Metadata = {
  title: "The team you sponsor",
  description: "Follow a capstone team's milestones on Brazework.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function SponsorPage({ params }: PageProps<"/sponsor/[token]">) {
  return (
    <main className="relative isolate grid min-h-dvh place-items-center px-6 py-16">
      <div className="app-backdrop absolute inset-0 -z-10" />
      <ThemeToggle className="absolute top-5 right-5" />
      <div className="w-full max-w-lg">
        <Link href="/" aria-label="Brazework home" className="mb-10 inline-block"><Logo /></Link>
        <Suspense fallback={<div className="h-96 shimmer rounded-3xl" />}>
          <Follow params={params} />
        </Suspense>
      </div>
    </main>
  );
}

const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "");

async function Follow({ params }: { params: PageProps<"/sponsor/[token]">["params"] }) {
  const { token } = await params;
  const f = await sponsorFollow(token);
  if (!f) {
    return (
      <section className="rounded-2xl border border-line bg-surface p-7 shadow-[var(--shadow)]">
        <h1 className="text-xl font-semibold tracking-tight">This link isn&apos;t valid any more.</h1>
        <p className="mt-2 text-sm text-muted">Follow links last 90 days. The newest email from the team has a fresh one.</p>
      </section>
    );
  }
  const signed = f.milestones.filter((m) => m.state === "signed").length;
  const waiting = f.milestones.length - signed;
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow)] sm:p-7">
        <p className="flex items-center gap-1.5 text-xs font-medium text-faint"><Building2 className="size-3.5" aria-hidden="true" /> {f.company} sponsors this capstone project</p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight">{f.project}</h1>
        {f.summary && <p className="mt-1.5 text-sm text-text-2">{f.summary}</p>}
        <p className="mt-3 flex items-start gap-1.5 text-[max(12px,0.8125rem)] text-muted"><GraduationCap className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /><span>{[classLine(f.class, f.term), f.school].filter(Boolean).join(" · ")}</span></p>
        {f.team.length > 0 && (
          <div className="mt-4">
            <h2 className="flex items-center gap-1.5 text-xs font-medium text-muted"><Users className="size-3.5" aria-hidden="true" /> The team</h2>
            <ul className="mt-1.5 space-y-1 text-sm">
              {f.team.map((t) => <li key={t.name}><span className="font-medium">{t.name}</span>{t.headline && <span className="text-muted"> · {t.headline}</span>}</li>)}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="ms-h" className="rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow)] sm:p-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="ms-h" className="text-[0.9375rem] font-semibold tracking-tight">Milestones</h2>
          <span className="text-xs text-muted">{signed} signed · {waiting} waiting</span>
        </div>
        {f.milestones.length ? (
          <ul className="mt-3 divide-y divide-line">
            {f.milestones.map((m, i) => (
              <li key={`${m.title}-${i}`} className="flex items-start gap-3 py-2.5">
                {m.state === "signed"
                  ? <BadgeCheck className="mt-0.5 size-4 shrink-0 text-ok" aria-label="Signed" />
                  : <span aria-label="Waiting to be signed" className="mt-1 block size-3 shrink-0 rounded-full border-2 border-dashed border-wait" />}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{m.title}</span>
                  <span className="block text-xs text-muted">
                    {[m.by, day(m.on)].filter(Boolean).join(" · ")}
                    {m.state === "signed" ? <> · Signed by {m.you_signed ? "you" : m.signed_by}</> : <> · Waiting to be signed</>}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-muted">Nothing logged yet. You&apos;ll get an email when the team logs its first milestone.</p>}
        <p className="mt-3 text-xs text-faint">To sign one off, use the link in the email about it: each link signs just that milestone, once.</p>
      </section>

      <section id="talk" aria-labelledby="talk-h" className="rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow)] sm:p-7">
        <h2 id="talk-h" className="flex items-center gap-2 text-[0.9375rem] font-semibold tracking-tight"><MessageSquare className="size-4 text-muted" aria-hidden="true" /> Talk to this team</h2>
        <p className="mt-1 text-sm text-muted">Your message reaches the team and their professor in Brazework. Their replies come to {f.email}; their own addresses stay private unless they share them.</p>
        {f.messages.length > 0 && (
          <ol aria-label="Messages with the team" className="mt-4 space-y-3">
            {f.messages.map((m) => (
              <li key={m.id} className={m.from_sponsor ? "rounded-xl border border-line bg-surface-2/60 p-3" : "rounded-xl border border-line p-3"}>
                <p className="text-xs text-muted"><span className="font-medium text-text-2">{m.name}</span>{m.from_sponsor ? ` · ${m.company ?? f.company}` : " · the team"} · <time dateTime={m.at}>{day(m.at)}</time></p>
                <p className="mt-1 text-sm whitespace-pre-wrap text-text">{m.body}</p>
              </li>
            ))}
          </ol>
        )}
        {f.can_write
          ? <TalkForm token={token} team={f.team.length ? f.team.map((t) => t.name.split(" ")[0]).join(", ") : "the team"} />
          : <p className="mt-3 text-sm text-muted">You stopped this team&apos;s emails. Start them again below to write to the team.</p>}
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5 text-sm shadow-[var(--shadow)]">
        <EmailSwitch token={token} email={f.email} following={f.following} />
      </section>
    </div>
  );
}
