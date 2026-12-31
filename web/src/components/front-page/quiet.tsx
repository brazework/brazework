import { Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/ui";
import { Hiring } from "./hiring";

// The quieter chapters of the landing page (redesign 2026-12): who it's for, who signs, the
// questions and the footer. No pinning here; the scenes around them carry the motion.

const PEOPLE = [
  { who: "Students", pic: "soarm-1", at: "50% 30%", body: "Your projects outlive the semester. Get them signed while your professor still remembers.", cta: "Start your record", href: "/signup", more: "/for/students", eg: ["The rover’s planner reached 48 of 50 goals", "Prof. Iyer", "CS 485 professor"] },
  { who: "Professionals", pic: "rover-3", at: "50% 50%", body: "The ticket closes and the credit fades. Keep what you shipped, signed by the people you shipped it with.", cta: "Start as a professional", href: "/signup?goal=job", more: "/for/professionals", eg: ["Cut deploys from 40 minutes to 6", "R. Okoro", "Tech lead"] },
  { who: "Clubs", pic: "doggo-1", at: "50% 60%", body: "Everybody saw it fly. Officers sign for who did what, and every member leaves with proof.", cta: "Bring your club", href: "#pilot", more: "/for/clubs", eg: ["The flight computer fired both parachutes", "A. Novak", "Club president"] },
] as const;

export function People() {
  return (
    <section id="for" aria-labelledby="for-h" className="bw-paper relative scroll-mt-16 py-20 md:py-28">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-10">
          <h2 id="for-h" className="bw-h2">Who it&apos;s for</h2>
          <p className="max-w-[30rem] text-[1.0625rem] leading-relaxed text-[var(--bw-muted)]">Anyone with something to show. Use Claude or ChatGPT? <Link href="/ai" className="font-medium text-[var(--bw-text)] underline underline-offset-4">Connect your AI</Link>.</p>
        </div>
        <ul className="pp">
          {PEOPLE.map((p) => (
            <li key={p.who} className="pp-one">
<span className="pp-shot"><Image src={`/open/${p.pic}.jpg`} alt="" fill sizes="(min-width: 900px) 24rem, 100vw" style={{ objectPosition: p.at }} /></span>
              <h3 className="bw-person-name">{p.who}</h3>
              <p className="pp-say">{p.body}</p>
              <p className="pp-eg"><span className="sr-only">Example: </span>{p.eg[0]}<small>Example, signed by {p.eg[1]}, {p.eg[2].toLowerCase().replace("cs", "CS")}</small></p>
              <p className="pp-go">
                <Link href={p.more} className="pp-more">How it works for {p.who.toLowerCase()}</Link>
                <Link href={p.href} className="pp-start">{p.cta}</Link>
              </p>
            </li>
          ))}
        </ul>
        <p className="kw-eg">Photos: SO-101 by TheRobotStudio, Open Source Rover by NASA JPL, Doggo by Stanford Student Robotics. Open projects, not Brazework members.</p>
        <Hiring />
      </div>
    </section>
  );
}

const FAQ: [string, React.ReactNode][] = [
  ["What is Brazework, in one line?", "A record of what you build, signed by the people who saw it. Send it with an application, or put it on LinkedIn or your résumé."],
  ["Who is it for?", "Anyone who builds, in any field: students, professionals and founders. Start with a result you helped deliver and someone who can confirm your part."],
  ["Will this get me a reply?", "Nobody can promise that. What you send is easier to believe, because they can open the evidence and see who signed it, with no account."],
  ["Who can sign my work?", "Someone who saw it happen: a professor, capstone sponsor, PI, club officer, manager or coworker. A work or university email carries the most weight, and the signature says which kind it came from. You can't sign your own work."],
  ["What about private or confidential work?", "Describe your contribution using details you have permission to share. Leave confidential names, files and numbers out. You choose what appears on your public profile."],
  ["I already have a job. Is this for me?", "Yes. Log what you ship, and a coworker, manager or client signs it from their work email, with no account. Nothing shows on your profile until you choose, so work for your employer is never public by accident."],
  ["What does Torch do?", "Torch is your AI agent. It reads a public GitHub project or your own words, writes up the result, finds what isn't signed yet and drafts the email to the person who saw it. It can find clubs, events and people too. It shows you each step, and nothing is posted or sent until you say yes. It never signs or verifies work."],
  ["Does this replace LinkedIn?", "Use both together. Add a signed result to LinkedIn so people can open the evidence and see who signed it."],
  ["What does it cost?", <>Your record is free, always, and so is signing. Clubs are free too. The plans are on <Link key="p" href="/pricing" className="font-medium text-[var(--bw-text)] underline underline-offset-4">the pricing page</Link>.</>],
];

// Questions that fold open, on the homepage, /companies and /pricing.
export function Questions({ items }: { items: readonly (readonly [string, React.ReactNode])[] }) {
  return (
    <div className="bw-faq">
      {items.map(([q, a]) => (
        <details key={q} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[1.0625rem] font-medium [&::-webkit-details-marker]:hidden">
            {q}<Plus className="size-5 shrink-0 text-[var(--bw-faint)] transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
          </summary>
          <p className="max-w-[40rem] pb-6 text-[1rem] leading-relaxed text-[var(--bw-muted)]">{a}</p>
        </details>
      ))}
    </div>
  );
}

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-h" className="bw-paper bw-paper-2 scroll-mt-16 py-20 md:py-28">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="faq-h" className="bw-h2">Common questions</h2>
          <p className="mt-4 text-[1.0625rem] leading-relaxed text-[var(--bw-muted)]">Something else? <a href="#pilot" className="font-medium text-[var(--bw-text)] underline underline-offset-4">Ask the founders</a>.</p>
        </div>
        <Questions items={FAQ} />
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
    <footer className="bw-footer mt-auto">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-5 pt-14 pb-[calc(env(safe-area-inset-bottom)+3.5rem)] sm:px-6 md:flex-row md:justify-between">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-[max(13px,0.875rem)] leading-relaxed text-[var(--bw-muted)]">Your work, signed by the people who saw it.</p>
          <p className="mt-6 text-[max(12px,0.8125rem)] text-[var(--bw-muted)]">© <Year /> Brazework, Inc.</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-12 gap-y-2.5 text-[max(13px,0.875rem)] text-[var(--bw-muted)] sm:grid-cols-3">
          {[["/#work", "What counts"], ["/#how", "How it works"], ["/for/students", "For students"], ["/for/professionals", "For professionals"], ["/for/clubs", "For clubs"], ["/companies", "For companies"], ["/schools", "For schools"], ["/pricing", "Pricing"], ["/plus", "Plus"], ["/ai", "Connect your AI"], ["/#pilot", "Start a pilot"], ["/login", "Log in"], ["/signup", "Sign up"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["#site-top", "Back to top"]].map(([h, l]) => (
            <a key={h} href={h} className="hover:text-[var(--bw-text)]">{l}</a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
