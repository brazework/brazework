import { Plus } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/ui";
import { PLUS } from "@/lib/pricing";

// The quieter chapters of the landing page (redesign 2026-12): who it's for, who signs, the
// questions and the footer. No pinning here; the scenes around them carry the motion.

const PEOPLE = [
  { who: "Students", body: "Class builds, capstones, research, clubs and internships in one record, each piece signed by the person who saw it. Free with your school email, and yours after you graduate.", cta: "Start your record", href: "/signup", more: "/for/students" },
  { who: "Professionals", body: "Log what you do at work, and a coworker, manager or client signs it from their work email. Nothing is public until you choose, and it moves with you when you change jobs.", cta: "Start as a professional", href: "/signup?goal=job", more: "/for/professionals" },
  { who: "Clubs", body: "Officers sign what members do, and your school sees what the club makes. Free for every club and member, from robotics and rocketry to hackathons.", cta: "Bring your club", href: "#pilot", more: "/for/clubs" },
  { who: "Schools", body: "Show off your students' signed builds, and connect them with capstone sponsors and employers.", cta: "What schools get", href: "/schools" },
] as const;

export function People() {
  return (
    <section id="for" aria-labelledby="for-h" className="bw-paper relative scroll-mt-16 py-20 md:py-28">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 id="for-h" className="bw-h2">Who it&apos;s for</h2>
            <p className="mt-4 max-w-[26rem] text-[17px] leading-relaxed text-[var(--bw-muted)]">Anyone whose work is seen by someone who can vouch for it. Which is everyone.</p>
            <p className="mt-6 text-[15px] text-[var(--bw-muted)]">Hiring? <Link href="/pricing#pricing-companies" className="font-medium text-[var(--bw-text)] underline underline-offset-4">Find people by signed work</Link>.<br />Use Claude or ChatGPT? <Link href="/ai" className="font-medium text-[var(--bw-text)] underline underline-offset-4">Connect your AI</Link>.</p>
          </div>
          <ul className="bw-people">
            {PEOPLE.map((p) => (
              <li key={p.who} className="bw-person">
                <h3 className="bw-person-name">{p.who}</h3>
                <p className="mt-3 max-w-[34rem] text-[16px] leading-relaxed text-[var(--bw-muted)]">{p.body}</p>
                <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
                  <Link href={p.href} className="bw-link font-medium">{p.cta}</Link>
                  {"more" in p && <Link href={p.more} className="bw-link text-[var(--bw-muted)]">How it works for {p.who.toLowerCase()}</Link>}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}


const FAQ: [string, React.ReactNode][] = [
  ["What is Brazework, in one line?", "A record of the work you've really done, each piece signed by someone who saw it happen."],
  ["Is it only for engineers?", "It's built for people who build: engineering, computing and science, and the clubs and teams around them. But any work someone saw and can sign works the same way, whatever you study."],
  ["Who can sign my work?", "Someone who saw it happen: a professor, capstone sponsor, PI, club officer, manager or coworker. A work or university email carries the most weight, and the signature says which kind it came from. You can't sign your own work."],
  ["What about private or confidential work?", "Log what you did, never private details about who you did it for. The person who signs already knows the specifics, so the record doesn't need them, and nothing is public until you choose."],
  ["I already have a job. Is this for me?", "Yes. Log what you ship, and a coworker, manager or client signs it from their work email, with no account. Nothing shows on your profile until you choose, so work for your employer is never public by accident."],
  ["What does Torch do?", "Torch is the AI built into Brazework. It drafts your write-ups, finds who should sign and plans your week. It never signs anything, and nothing is saved until you say yes."],
  ["Does this replace LinkedIn?", "No, it works with it. LinkedIn is where people look; Brazework is the proof they find when they click."],
  ["What does it cost?", <>Free for students, clubs and the people who sign, always. Professionals start free, and {PLUS.name} adds more Torch and every company that looked at your work. Schools pay per school, never per student. Every price is on <Link key="p" href="/pricing" className="font-medium text-[var(--bw-text)] underline underline-offset-4">the pricing page</Link>.</>],
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-h" className="bw-paper bw-paper-2 scroll-mt-16 py-20 md:py-28">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="faq-h" className="bw-h2">Questions, answered</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-[var(--bw-muted)]">Something else? <a href="#pilot" className="font-medium text-[var(--bw-text)] underline underline-offset-4">Ask the founders</a>.</p>
        </div>
        <div className="bw-faq">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[17px] font-medium [&::-webkit-details-marker]:hidden">
                {q}<Plus className="size-5 shrink-0 text-[var(--bw-faint)] transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="max-w-[40rem] pb-6 text-[16px] leading-relaxed text-[var(--bw-muted)]">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

async function Year() {
  "use cache";
  return new Date().getFullYear();
}

export function HomeFooter() {
  return (
    <footer data-tone="ink" className="bw-ink">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-5 pt-14 pb-[calc(env(safe-area-inset-bottom)+3.5rem)] sm:px-6 md:flex-row md:justify-between">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-[14px] leading-relaxed text-white/55">Your work, signed by the people who saw it.</p>
          <p className="mt-6 text-[13px] text-white/40">© <Year /> Brazework, Inc.</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-12 gap-y-2.5 text-[14px] text-white/65 sm:grid-cols-3">
          {[["/#work", "What counts"], ["/#how", "How it works"], ["/for/students", "For students"], ["/for/professionals", "For professionals"], ["/for/clubs", "For clubs"], ["/schools", "For schools"], ["/pricing", "Pricing"], ["/ai", "Connect your AI"], ["/#pilot", "Start a pilot"], ["/login", "Log in"], ["/signup", "Sign up"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["#top", "Back to top"]].map(([h, l]) => (
            <a key={h} href={h} className="hover:text-white">{l}</a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
