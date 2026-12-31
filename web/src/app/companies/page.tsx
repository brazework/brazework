import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Ban, Clock, FileSearch, GitCommitHorizontal, Link2, MessageSquareText, ShieldCheck, UserCheck, Users } from "lucide-react";
import { Gem } from "@/components/app/gem";
import { WorkCheckReportView } from "@/components/check/report";
import { FIX } from "@/components/front-page/words";
import { PageHero } from "@/components/home/page-hero";
import { BwSite } from "@/components/home/site";
import { SAMPLE_REPORT } from "@/lib/work-check-sample";

export const metadata: Metadata = {
  title: "For hiring teams",
  description: "Send an applicant one link. In about five minutes they show a real project, and you get a clear report on whether the work is theirs, before you spend an interview on it.",
};

// /companies: the page for hiring teams (Linear BRA-130, the company-first direction, Josh 2026-12-08).
// One idea: before you spend an interview, know the applicant really did the work. It reads in two
// minutes: why now, the three steps, what Torch checks and never does, the sample report itself, and
// one ask (a pilot on one open role). Work checks are in pilot: the page says the founders run the first
// ones with each company, so nobody pays for something that isn't there. Never "background check" or
// "screening": proof the applicant chose to share (docs/strategy.md, 2026-11-30).

const WHY = [
  { Icon: FileSearch, title: "Résumés are free to write", body: "AI writes a polished résumé and cover letter in seconds. They all look the same, and none of them prove anything." },
  { Icon: Users, title: "Tests can be outsourced", body: "Take-homes and coding tests get done by a friend or a tool. 91% of recruiters have caught a candidate being deceptive." },
  { Icon: Clock, title: "Interviews are the expensive part", body: "Every engineer hour spent on someone who can't do the work is an hour not spent building." },
];

const STEPS = [
  { Icon: Link2, n: "1", title: "Send a link", body: "Type the applicant's email and the role. They get one link, with no account to make." },
  { Icon: MessageSquareText, n: "2", title: "They show their work in about 5 minutes", body: "They share a real project and answer three questions Torch writes from that project's own code. Someone who saw them build it can vouch with one click." },
  { Icon: ShieldCheck, n: "3", title: "Read a clear report", body: "Green, yellow or red, with three plain reasons on top and the evidence under it. It reads in two minutes." },
];

const CHECKS = [
  { Icon: GitCommitHorizontal, title: "Is the work theirs?", body: "Who wrote the commits and over how long, and whether the project appeared all at once just before they applied." },
  { Icon: MessageSquareText, title: "Can they explain it?", body: "Three questions about their own design choices. Someone who built it answers easily; someone who copied it usually can't." },
  { Icon: UserCheck, title: "Did someone see them do it?", body: "A professor, manager or teammate confirms from their work or school email. Torch notices when the voucher isn't independent." },
];

const NEVER = [
  "Rejects anyone. Torch explains what it found; your team decides.",
  "Looks at anything the applicant didn't choose to share.",
  "Judges anything but the work: no age, photos, names or schools in the result.",
];

export default function CompaniesPage() {
  return (
    <BwSite>
      <main>
        <PageHero hid="companies-h" kicker="Brazework for hiring teams" title={<>Know what to ask.</>}
          lead={FIX + " Send a candidate one link. In about five minutes they show something they built and someone who saw it can vouch. Your engineer gets one page with the questions to ask before the interview."}
          actions={<>
            <Link href="/book?kind=talent" className="bw-btn">Set up your company <ArrowRight className="size-4" aria-hidden="true" /></Link>
            <Link href="/companies/sample" className="bw-btn bw-btn-ghost">See a sample report</Link>
          </>}
          note="Free for applicants. Your first three checks are free; after that, $250 covers every applicant for that role." />

        <section aria-labelledby="why-h" className="bw-paper py-16 md:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <h2 id="why-h" className="bw-h2 max-w-[22ch]">Hiring stopped being able to trust paper</h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {WHY.map(({ Icon, title, body }) => (
                <li key={title} className="reveal panel-raised rounded-2xl p-6">
                  <Gem size="lg"><Icon /></Gem>
                  <p className="mt-4 text-lg font-semibold tracking-tight">{title}</p>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">{body}</p>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-faint">Source: <a href="https://www.greenhouse.com/newsroom/an-ai-trust-crisis-70-of-hiring-managers-trust-ai-to-make-faster-and-better-hiring-decisions-only-8-of-job-seekers-call-it-fair" className="underline underline-offset-2" rel="noopener noreferrer" target="_blank">Greenhouse, 2025</a>.</p>
          </div>
        </section>

        <section id="how" aria-labelledby="how-h" className="border-y border-line bg-surface-2/60 py-16 md:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <h2 id="how-h" className="bw-h2 max-w-[20ch]">How a work check works</h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {STEPS.map(({ Icon, n, title, body }) => (
                <li key={n} className="reveal rounded-2xl border border-line bg-surface p-6">
                  <div className="flex items-center gap-3"><Gem tone="brand"><Icon /></Gem><span className="font-mono text-xs text-faint">Step {n}</span></div>
                  <p className="mt-4 text-lg font-semibold tracking-tight">{title}</p>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="checks-h" className="bw-paper py-16 md:py-24">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14">
            <div>
              <h2 id="checks-h" className="bw-h2 max-w-[18ch]">What Torch checks</h2>
              <p className="mt-4 max-w-[34rem] text-lg leading-relaxed text-muted">Torch is the AI in Brazework. It reads the project so your recruiter doesn&apos;t have to, and says what it found in plain words.</p>
              <ul className="mt-8 flex flex-col gap-5">
                {CHECKS.map(({ Icon, title, body }) => (
                  <li key={title} className="flex gap-4">
                    <Gem tone="ok" size="lg"><Icon /></Gem>
                    <div><p className="font-semibold tracking-tight">{title}</p><p className="mt-1 text-[15px] leading-relaxed text-muted">{body}</p></div>
                  </li>
                ))}
              </ul>
              <div className="reveal mt-8 rounded-2xl border border-line bg-surface p-5">
                <p className="flex items-center gap-2 font-semibold tracking-tight"><Ban className="size-4 text-muted" aria-hidden="true" />What Torch never does</p>
                <ul className="mt-3 flex flex-col gap-2">{NEVER.map((x) => <li key={x} className="text-[15px] leading-relaxed text-text-2">{x}</li>)}</ul>
              </div>
            </div>
            <div id="sample">
              <WorkCheckReportView report={SAMPLE_REPORT} sample />
              <p className="mt-3 text-center text-sm text-muted"><Link href="/companies/sample" className="underline underline-offset-2">Open the sample on its own page</Link></p>
            </div>
          </div>
        </section>

        <section aria-labelledby="fair-h" className="bw-paper pb-16 md:pb-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <div className="reveal panel-raised flex flex-col gap-4 rounded-2xl p-6 sm:flex-row sm:p-8">
              <Gem tone="ok" size="lg"><ShieldCheck /></Gem>
              <div>
                <h2 id="fair-h" className="text-xl font-semibold tracking-tight">Fair to applicants</h2>
                <p className="mt-2 max-w-[48rem] text-[16px] leading-relaxed text-muted">Applicants choose the project they share, and nothing reaches you until they send it. It&apos;s free for them, takes about five minutes, and they keep their checked work on a free Brazework record they can reuse for the next job, instead of another take-home.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="pilot" aria-labelledby="pilot-h" className="border-t border-line bg-surface-2/60 py-16 md:py-24">
          <div className="mx-auto max-w-3xl px-5 text-center sm:px-6">
            <h2 id="pilot-h" className="bw-h2 mx-auto max-w-[20ch]">Try it on one open role</h2>
            <p className="mx-auto mt-4 max-w-[36rem] text-lg leading-relaxed text-muted">Your first three checks are free. After that, $250 covers every applicant for that role, and $1,000 a role has Brazework find the people and introduce you. A founder replies within a day.</p>
            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Link href="/book?kind=talent" className="bw-btn">Set up your company <ArrowRight className="size-4" aria-hidden="true" /></Link>
              <Link href="/companies/sample" className="bw-btn bw-btn-ghost">See a sample report</Link>
            </div>
          </div>
        </section>
      </main>
    </BwSite>
  );
}
