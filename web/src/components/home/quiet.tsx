import { Plus } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/ui";
import { PLUS } from "@/lib/pricing";

// The quieter chapters of the landing page (redesign 2026-12): who it's for, who signs, the
// questions and the footer. No pinning here; the scenes around them carry the motion.

const PEOPLE = [
  { who: "Students", body: "Keep signed projects, research and internships together. Take them with you after graduation and share them when you apply.", cta: "Start your record", href: "/signup", more: "/for/students" },
  { who: "Professionals", body: "Keep a record of what you shipped or improved. A coworker, manager or client can sign it, and you decide what to share.", cta: "Start as a professional", href: "/signup?goal=job", more: "/for/professionals" },
  { who: "Clubs", body: "Club officers can sign members' contributions so students have proof of their role when the project ends.", cta: "Bring your club", href: "#pilot", more: "/for/clubs" },
  { who: "Schools", body: "Showcase work students choose to share, give sponsors an easy way to sign results and see participation across programs.", cta: "What schools get", href: "/schools" },
] as const;

export function People() {
  return (
    <section id="for" aria-labelledby="for-h" className="bw-paper relative scroll-mt-16 py-20 md:py-28">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 id="for-h" className="bw-h2">Who it&apos;s for</h2>
            <p className="mt-4 max-w-[26rem] text-[17px] leading-relaxed text-[var(--bw-muted)]">Start with something you made, improved or helped ship. Ask someone who saw the work to sign it.</p>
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
  ["What is Brazework, in one line?", "A portable record of your work, with evidence and a signature from someone who saw it."],
  ["Is it only for engineers?", "You can record work in any field. Start with a result you helped deliver and someone who can confirm your part."],
  ["Who can sign my work?", "Someone who saw it happen: a professor, capstone sponsor, PI, club officer, manager or coworker. A work or university email carries the most weight, and the signature says which kind it came from. You can't sign your own work."],
  ["What about private or confidential work?", "Describe your contribution using details you have permission to share. Leave confidential names, files and numbers out. You choose what appears on your public profile."],
  ["I already have a job. Is this for me?", "Yes. Log what you ship, and a coworker, manager or client signs it from their work email, with no account. Nothing shows on your profile until you choose, so work for your employer is never public by accident."],
  ["What does Torch do?", "Torch is the AI built into Brazework. It can draft a write-up, suggest a reviewer and help plan your week. You review its suggestions, and a person signs your work."],
  ["Does this replace LinkedIn?", "Use both together. Add a signed result to LinkedIn so people can open the evidence and see who signed it."],
  ["What does it cost?", <>Free for students, clubs and the people who sign, always. Professionals start free, and {PLUS.name} adds more Torch each day and names verified companies that viewed your profile in the last 90 days. Schools pay per school, never per student. Every price is on <Link key="p" href="/pricing" className="font-medium text-[var(--bw-text)] underline underline-offset-4">the pricing page</Link>.</>],
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-h" className="bw-paper bw-paper-2 scroll-mt-16 py-20 md:py-28">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="faq-h" className="bw-h2">Common questions</h2>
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
    <footer data-tone="ink" className="bw-ink bw-footer mt-auto">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-5 pt-14 pb-[calc(env(safe-area-inset-bottom)+3.5rem)] sm:px-6 md:flex-row md:justify-between">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-[14px] leading-relaxed text-white/55">Your work, signed by the people who saw it.</p>
          <p className="mt-6 text-[13px] text-white/40">© <Year /> Brazework, Inc.</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-12 gap-y-2.5 text-[14px] text-white/65 sm:grid-cols-3">
          {[["/#work", "What counts"], ["/#how", "How it works"], ["/for/students", "For students"], ["/for/professionals", "For professionals"], ["/for/clubs", "For clubs"], ["/companies", "For companies"], ["/schools", "For schools"], ["/pricing", "Pricing"], ["/plus", "Plus"], ["/ai", "Connect your AI"], ["/#pilot", "Start a pilot"], ["/login", "Log in"], ["/signup", "Sign up"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["#site-top", "Back to top"]].map(([h, l]) => (
            <a key={h} href={h} className="hover:text-white">{l}</a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
