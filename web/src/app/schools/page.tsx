import type { Metadata } from "next";
import { ArrowRight, Check, Lock, Minus } from "lucide-react";
import { Gem } from "@/components/app/gem";
import Link from "next/link";
import { PageHero } from "@/components/home/page-hero";
import { BwSite } from "@/components/home/site";
import { ScrollStory } from "@/components/landing/scroll-story";
import { Organizations } from "@/components/landing/organizations";
import { PortalTour } from "@/components/landing/portal";
import { OfficesTour } from "@/components/landing/schools-interactive";

export const metadata: Metadata = {
  title: "For schools",
  description: "Show off your students' verified class and club work, connect them with recruiters, and give capstone sponsors results they can sign off. Students and clubs never pay.",
};

// /schools: the page for the people who buy (the school-first realignment, 2026-11-26,
// docs/strategy.md). An engineering dean, a student life office or a career center reads it in two
// minutes: the portal itself to try (portal.tsx), what each office gets, how it rolls out, what it
// adds beside the LMS, privacy, and a form to talk to us. Not a learning platform (founders,
// 2026-11-29, BRA-8): no courses, grading, quizzes or attendance here. No prices on this page
// (founders, 2026-11-27): a school talks to the founders, and /pricing lists them. The hero follows
// the visitor's theme. What's built is said plainly; what's being built with pilot schools says so.
// A journey since 2026-12-01: the portal, the offices and how it rolls out each lock and play as you
// scroll (portal.tsx PortalTour, schools-interactive.tsx OfficesTour, scroll-story.tsx), on a phone
// as on a laptop, and what Brazework adds arrives row by row.

const HOW = [
  { n: "1", title: "Students join with their school email", body: "Their domain places them at your school automatically. No codes, no invites, no IT ticket. Students already on Brazework are waiting when you sign up." },
  { n: "2", title: "Faculty sign on from your list", body: "Faculty accounts come only from your school's own list, because only faculty verify class projects. Club advisors and officers verify club work." },
  { n: "3", title: "Projects live under a class or a club", body: "A teacher assigns a project group, or students list their project under a class they take. Updates, milestones, files and 3D models, by class and semester." },
  { n: "4", title: "Faculty verify, your offices see it", body: "A professor confirms the work and each student's part. It counts in your reports, and it stays on the student's record after they graduate." },
];

// What Brazework adds beside the school's LMS (it never replaces it). The fourth field marks what's
// being built with the pilot schools, so no school pays for something not there yet.
const ADDS: [string, string, string, boolean][] = [
  ["Showcase", "A few photos on the department site", "Every verified class and club project the student makes public, for prospective students, families and donors", false],
  ["Recruiting", "Students describe their projects on a résumé", "Recruiters search by verified work and see who vouched for it", false],
  ["Capstone sponsors", "Slides emailed at the end of the semester", "Sponsors follow their team's verified milestones and sign off results by email, no account needed", false],
  ["Teams", "Whoever wrote the report gets the credit", "Each member's part on record, verified", false],
  ["Evidence", "Files in a shared drive", "CAD you can turn, test logs and video, with who verified it", false],
  ["Accreditation", "Assembled by hand each cycle", "Verified work counted by ABET outcome, ready for the self-study", true],
  ["Placement", "A survey after graduation", "Which employers viewed and contacted your students", true],
  ["After graduation", "Lost in old folders", "The verified work stays on the student's record", false],
];


export default function SchoolsPage() {
  return (
    <BwSite>
      <main>
        <PageHero hid="schools-h" kicker="Brazework for schools" title={<>Your students&apos; best work, verified and seen.</>}
          lead="Faculty and club officers verify what your students build. Admissions gets a showcase, the career center gets recruiters looking at real work, capstone sponsors get results they can sign off, student life sees its clubs and your dean gets the evidence. Students and clubs never pay."
          actions={<>
            <Link href="#portal" className="bw-btn">Try the portal <ArrowRight className="size-4" aria-hidden="true" /></Link>
            <Link href="#pilot" className="bw-btn bw-btn-ghost">Talk to us</Link>
          </>}
          note="Start with one capstone or one club this semester. It sits beside your LMS, so there's nothing to switch." />

        <PortalTour />

        <OfficesTour />

        <ScrollStory steps={HOW} />

        <section aria-labelledby="adds-h" className="bw-paper py-16 md:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <h2 id="adds-h" className="bw-h2 max-w-[20ch]">Beside Blackboard and Canvas, not instead of them</h2>
            <p className="mt-5 max-w-[42rem] text-lg leading-relaxed text-muted">Keep your LMS for teaching. Brazework is where the work your students build gets verified by the person who saw it, shown off, and seen by the companies that sponsor and hire them. Start with your capstones and club builds.</p>
            {/* A phone: one raised card per row, each arriving as you scroll. */}
            <ul className="mt-8 flex flex-col gap-3 md:hidden">
              {ADDS.map(([what, today, us, soon]) => (
                <li key={what} className="adds-row panel-raised rounded-2xl p-4">
                  <p className="flex flex-wrap items-center gap-2 font-semibold tracking-tight">{what}{soon && <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[10px] font-normal whitespace-nowrap text-faint">With pilot schools</span>}</p>
                  <p className="mt-2 flex gap-2 text-[14px] leading-snug text-muted"><Minus className="mt-0.5 size-4 shrink-0 text-faint" aria-hidden="true" /><span><span className="sr-only">Today: </span>{today}</span></p>
                  <p className="mt-1.5 flex gap-2 text-[14px] leading-snug font-medium text-text"><Check className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden="true" /><span><span className="sr-only">With Brazework: </span>{us}</span></p>
                </li>
              ))}
            </ul>
            <div className="reveal mt-8 overflow-x-auto rounded-2xl border border-line bg-surface max-md:hidden">
              <table className="w-full min-w-[640px] text-left text-[15px]">
                <thead className="bg-surface-2 text-sm text-muted"><tr><th className="px-5 py-3 font-medium"><span className="sr-only">What</span></th><th className="px-5 py-3 font-medium">Today</th><th className="px-5 py-3 font-medium text-text">With Brazework</th></tr></thead>
                <tbody>
                  {ADDS.map(([what, today, us, soon]) => (
                    <tr key={what} className="adds-row border-t border-line align-top">
                      <td className="px-5 py-3.5 font-medium">{what}</td>
                      <td className="px-5 py-3.5 text-muted">{today}</td>
                      <td className="px-5 py-3.5 text-text-2">{us}{soon && <span className="ml-2 rounded-full border border-line px-2 py-0.5 font-mono text-[11px] whitespace-nowrap text-faint">With pilot schools</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section aria-labelledby="privacy-h" className="bw-paper pb-16 md:pb-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <div className="reveal panel-raised flex flex-col gap-4 rounded-2xl p-6 sm:flex-row sm:p-8">
              <Gem tone="ok" size="lg"><Lock /></Gem>
              <div>
              <h2 id="privacy-h" className="text-xl font-semibold tracking-tight">Student privacy</h2>
              <p className="mt-2 max-w-[48rem] text-[16px] leading-relaxed text-muted">We sign a data agreement with your school (FERPA) before any class data comes in. Class work is private to the class by default, and each student chooses what goes on their public record. Your offices see counts, never a student&apos;s private work.</p>
              </div>
            </div>
          </div>
        </section>

        <Organizations />
      </main>
    </BwSite>
  );
}
