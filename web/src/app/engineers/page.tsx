import { ArrowRight, Building2, Check, EyeOff, FileLock2, GraduationCap, PenLine, Search, ShieldCheck, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Gem } from "@/components/app/gem";
import { PageHero } from "@/components/home/page-hero";
import { BwSite } from "@/components/home/site";
import { H2 } from "@/components/landing/sections";
import { TALENT } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "The signed record of what engineers build",
  description: "Log your week in two minutes. The person who saw the work signs in five seconds. Companies hire from signed work, not résumés.",
  alternates: { canonical: "/engineers" },
  robots: { index: false }, // a preview of the new front door (Linear BRA-150), not linked from the site yet
};

// /engineers: the engineers-first front door from the Dec 16 strategy doc ("Brazework: the new flow,
// business model and YC plan"). Engineers and students use it free; companies pay to hire from signed
// work. Every part it describes is built behind it: the weekly log with two drafts and the leak check
// (/work), the five-second sign page (/verify/[token]), share links (/d/[slug]) and employer search with
// the employer shield (/employers/search). Prices come from lib/pricing.ts; the pilot price isn't set.

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const H3 = "text-[17px] font-semibold tracking-tight";

const LOOP = [
  { icon: Sparkles, tone: "brand" as const, step: "Friday, 2 minutes", title: "Log your week", body: "Say what you finished, or paste notes, a test summary or commit messages. Torch writes two drafts: a private entry for your review, and one public line with the outcome and the numbers." },
  { icon: ShieldCheck, tone: "neutral" as const, step: "Before anything leaves", title: "The leak check", body: "Part numbers, code names, internal links and exact specs are caught before you save. You approve every word. Your files never leave your computer." },
  { icon: PenLine, tone: "ok" as const, step: "5 seconds, no account", title: "The person who saw it signs", body: "Your lead, mentor or professor gets one line by email, ticks “accurate and nothing confidential”, and signs from their work address. Edit the line later and the signature voids itself." },
];

const FIELDS = [
  { field: "Mechanical", line: "Cut bracket weight 18%; passed qualification at 1.5× load", who: "Design or test lead" },
  { field: "Aerospace", line: "Led a thermal-vac campaign; zero anomalies in 6 cycles", who: "Test or program lead" },
  { field: "Electrical", line: "Board from schematic to first article; 94% efficiency", who: "Hardware lead" },
  { field: "Civil", line: "Foundation redesign 3 weeks early; 12% less concrete", who: "Project engineer, PE" },
  { field: "Chemical and lab", line: "Raised batch yield 6 points", who: "PI or process lead" },
  { field: "Software and data", line: "Cut inference latency 22% on edge hardware", who: "Tech lead or reviewer" },
];

const RULES = [
  { icon: FileLock2, title: "Files stay on your computer", body: "Only the cleaned public line is sent. Drawings, data and code never are." },
  { icon: EyeOff, title: "Hidden from your own company", body: "Set your employer once and its recruiters never see you, even when you're open to work." },
  { icon: Check, title: "Both sides clear it", body: "You and your signer both confirm the line holds nothing confidential. Export-controlled work gets an extra prompt." },
];

export default function EngineersPage() {
  return (
    <BwSite>
      <main>
        <PageHero hid="eng-h" kicker="For engineers, in every field" title={<>Your work, signed by the people who saw it.</>}
          lead={<>Log what you built in two minutes on Friday. Your lead signs it in five seconds. Keep a record no résumé can fake, for your next review and your next job.</>}
          actions={<>
            <Link href="/signup" className="bw-btn">Start your record <ArrowRight className="size-4" aria-hidden="true" /></Link>
            <a href="#companies" className="bw-btn bw-btn-ghost">I&rsquo;m hiring</a>
          </>}
          note="Free for engineers and students. No files leave your computer.">
          <div className="relative mx-auto w-full max-w-xl px-5 pb-20 sm:px-6">
            <figure className="panel-raised rounded-2xl p-5 text-left">
              <figcaption className="flex items-center justify-between text-[12px] text-faint"><span>Example · Sam Rivera, test engineer</span><span className="rounded-full bg-surface-2 px-2 py-0.5">Signed</span></figcaption>
              <p className="mt-3 text-[17px] leading-snug font-medium">Ran a 6-cycle thermal-vac qualification campaign on a flight star-tracker unit; zero anomalies and two weeks ahead of schedule.</p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[12px]">
                {["Schedule −2 weeks", "Qualification testing", "Thermal testing"].map((t) => <span key={t} className="rounded-md border border-line px-1.5 py-0.5 text-muted">{t}</span>)}
              </div>
              <p className="mt-4 flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[13px]">
                <Check className="size-4 text-ok" aria-hidden="true" /> Signed by Priya Shah, Test Engineering Lead <span className="text-faint">· @northwind-aero.example</span>
              </p>
            </figure>
          </div>
        </PageHero>

        <div className="mx-auto flex max-w-6xl flex-col gap-16 px-5 pt-16 pb-20 sm:px-6 md:gap-24 md:pt-24 md:pb-24">
          <section aria-labelledby="loop-h" className="reveal">
            <h2 id="loop-h" className={H2}>Two minutes a week. No writing.</h2>
            <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-muted">The same loop every Friday, from your first club project to staff engineer. It works in Brazework, or from Claude, ChatGPT, Copilot or Cursor: say &ldquo;log my week&rdquo;.</p>
            <ol className="mt-8 grid grid-cols-1 gap-3 md:grid-cols-3">
              {LOOP.map((s) => (
                <li key={s.title} className="panel-raised flex gap-4 rounded-2xl p-5">
                  <Gem tone={s.tone} size="lg"><s.icon /></Gem>
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-faint">{s.step}</p>
                    <h3 className={H3}>{s.title}</h3>
                    <p className="mt-1 text-[14px] leading-relaxed text-muted">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-5 text-[15px] text-muted">Then use it the same week: a review packet, a résumé line, or a link you send a hiring manager.</p>
          </section>

          <section aria-labelledby="fields-h" className="reveal">
            <h2 id="fields-h" className={H2}>Not just code. Every kind of engineering.</h2>
            <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-muted">A mechanical or aerospace engineer has no GitHub, and their best work is under NDA. Brazework records the outcome, not the files.</p>
            <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FIELDS.map((f) => (
                <li key={f.field} className="panel-raised flex flex-col rounded-2xl p-4">
                  <span className="text-[12px] font-medium text-brand">{f.field}</span>
                  <span className="mt-1.5 text-[15px] leading-snug">&ldquo;{f.line}&rdquo;</span>
                  <span className="mt-auto pt-3 text-[13px] text-faint">Signs: {f.who}</span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="safe-h" className="reveal">
            <h2 id="safe-h" className={H2}>Safe to use at work</h2>
            <ul className="mt-8 grid grid-cols-1 gap-3 md:grid-cols-3">
              {RULES.map((r) => (
                <li key={r.title} className="panel-raised flex gap-3.5 rounded-2xl p-4">
                  <Gem tone="ok" size="md"><r.icon /></Gem>
                  <div className="min-w-0">
                    <h3 className="font-semibold">{r.title}</h3>
                    <p className="mt-1 text-[14px] leading-relaxed text-muted">{r.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="students-h" className="reveal panel-raised grid grid-cols-1 gap-6 rounded-3xl p-6 sm:p-8 md:grid-cols-[auto_1fr] md:items-center">
            <Gem tone="brand" size="lg"><GraduationCap /></Gem>
            <div>
              <h2 id="students-h" className="text-[1.375rem] font-semibold tracking-[-0.02em] sm:text-2xl">Students start the same record</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">Your professor or club lead signs your senior design, rocketry or lab work from their school address. Sign up with a personal email and the record comes with you to your first job.</p>
            </div>
          </section>

          <section id="companies" aria-labelledby="co-h" className="reveal scroll-mt-24">
            <h2 id="co-h" className={H2}>For companies: hire from signed work</h2>
            <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-muted">Résumés are now written by AI. Every claim here was signed by someone who saw the work, from a work or school address you can check.</p>
            <div className="mt-8 grid grid-cols-1 gap-3 lg:grid-cols-3">
              <div className="panel-raised flex flex-col rounded-2xl p-5">
                <Gem size="md"><Search /></Gem>
                <h3 className={`${H3} mt-3`}>Search by signed work</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-muted">Filter by field, skill, stage and who signed. Open a line, see the signer&rsquo;s role and company, message the engineer, get a Friday alert for new matches.</p>
              </div>
              <div className="panel-raised flex flex-col rounded-2xl p-5">
                <Gem size="md"><Building2 /></Gem>
                <h3 className={`${H3} mt-3`}>Never your own staff</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-muted">Companies are verified, and engineers are hidden from their own employer. That&rsquo;s why engineers trust it with their best work.</p>
              </div>
              <div className="panel-raised flex flex-col rounded-2xl p-5 ring-1 ring-brand/40">
                <p className="text-[12px] font-medium text-brand">Start here</p>
                <h3 className={`${H3} mt-1`}>90-day design-partner pilot</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-muted">Search, messages and work checks for applicants, set up with the founders around one role you&rsquo;re hiring for. Credited toward a year.</p>
                <p className="mt-4 text-[14px]"><span className="font-semibold">Then {usd(TALENT.starter)}</span> a year for one seat, or <span className="font-semibold">{usd(TALENT.plan)}</span> for a hiring team of {TALENT.planSeats}.</p>
                <Link href="/book?kind=talent" className="bw-btn mt-5 self-start">Talk to us <ArrowRight className="size-4" aria-hidden="true" /></Link>
              </div>
            </div>
          </section>

          <section aria-labelledby="end-h" className="reveal flex flex-col items-center text-center">
            <h2 id="end-h" className={H2}>Start this Friday.</h2>
            <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted">Log one thing you finished this week and ask the person who saw it to sign. Two minutes for you, five seconds for them.</p>
            <Link href="/signup" className="bw-btn mt-7">Start your record <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </section>
        </div>
      </main>
    </BwSite>
  );
}
