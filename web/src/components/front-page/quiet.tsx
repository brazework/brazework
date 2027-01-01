import { NOT_YET, introductionsOn } from "@/lib/introductions";
import { Plus } from "lucide-react";
import Image from "next/image";
import { Pipeline } from "@/components/front-page/pipeline";
import Link from "next/link";
import { Logo } from "@/components/ui";

// The quieter chapters of the landing page (redesign 2026-12): who it's for, who signs, the
// questions and the footer. No pinning here; the scenes around them carry the motion.

const PEOPLE = [
  { who: "Students", pic: "/open/soarm-0.jpg", at: "50% 45%", body: "Your projects outlive the semester. Get them signed while your professor still remembers.", cta: "Start your record", href: "/signup", eg: ["The robot arm copied 48 of 50 moves", "Prof. Iyer", "CS 485 professor"] },
  { who: "Professionals", pic: "", at: "", body: "The ticket closes and the credit fades. Keep what you shipped, signed by the people you shipped it with.", cta: "Start as a professional", href: "/signup?goal=job", eg: ["Cut deploys from 40 minutes to 6", "R. Okoro", "Tech lead"] },
  { who: "Clubs", pic: "/front/rocket-launch.jpg", at: "50% 33%", body: "Everybody saw it fly. Officers sign for who did what, and every member leaves with proof.", cta: "Bring your club", href: "#pilot", eg: ["The flight computer fired both parachutes", "A. Novak", "Club president"] },
] as const;

export function People() {
  return (
    <section id="for" aria-labelledby="for-h" className="bw-paper relative scroll-mt-16 py-16 md:py-20">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-10">
          <h2 id="for-h" className="bw-h2">Who it&apos;s for</h2>
          <p className="max-w-[30rem] text-[1.0625rem] leading-relaxed text-[var(--bw-muted)]">Anyone with something to show. Use Claude or ChatGPT? <Link href="/ai" className="font-medium text-[var(--bw-text)] underline underline-offset-4">Connect your AI</Link>.</p>
        </div>
        <ul className="pp">
          {PEOPLE.map((p) => (
            <li key={p.who} className="pp-one">
<span className="pp-shot">{p.pic ? <Image src={p.pic} alt="" fill sizes="(min-width: 900px) 24rem, 100vw" style={{ objectPosition: p.at }} /> : <Pipeline />}</span>
              <h3 className="bw-person-name">{p.who}</h3>
              <p className="pp-say">{p.body}</p>
              <p className="pp-eg"><span className="sr-only">Example: </span>{p.eg[0]}<small>Example, signed by {p.eg[1]}, {p.eg[2].toLowerCase().replace("cs", "CS")}</small></p>
              <p className="pp-go">
                <Link href={p.href} className="pp-start">{p.cta}</Link>
              </p>
            </li>
          ))}
        </ul>
        <p className="kw-eg">Photos: SO-100 robot arms by TheRobotStudio; NASA/Emmett Given (the launch). Nobody in them is a Brazework member.</p>
      </div>
    </section>
  );
}

const FAQ: [string, React.ReactNode][] = [
  ["What is Brazework, in one line?", "The signed record of what people actually built. Companies meet builders through it, and pay when they hire."],
  ["Who is it for?", "Anyone who builds, in any field: students, professionals and founders. Start with a result you helped deliver and someone who can confirm your part."],
  ["Will this get me a reply?", "Nobody can promise that. What you send is easier to believe, because they can open the evidence and see who signed it, with no account."],
  ["Who can sign my work?", "Someone who saw it happen: a professor, capstone sponsor, PI, club officer, manager or coworker. A work or university email carries the most weight, and the signature says which kind it came from. You can't sign your own work."],
  ["What about private or confidential work?", "Describe your contribution using details you have permission to share. Leave confidential names, files and numbers out. You choose what appears on your public profile."],
  ["I already have a job. Is this for me?", "Yes. Log what you ship, and a coworker, manager or client signs it from their work email, with no account. Nothing shows on your profile until you choose, so work for your employer is never public by accident."],
  ["What does Torch do?", "Torch is your AI agent. It reads a public GitHub project or your own words, writes up the result, finds what isn't signed yet and drafts the email to the person who saw it. It can find clubs, events and people too. It shows you each step, and nothing is posted or sent until you say yes. It never signs or verifies work."],
  ["What is a signature worth?", "It’s one person’s word that they saw the work, with their name, their role and the kind of email they signed from. You can open the evidence and judge it yourself."],
  ["How do I meet a company?", !introductionsOn() ? `${NOT_YET.builders} You’ll talk only if you both say yes, and a company never sees what you told Torch.` : "Turn on being found. When your signed work fits what a company needs, Torch tells you both. You talk only if you both say yes, and a company never sees what you told Torch."],
  ["What does it cost?", <>{introductionsOn() ? "Your record, signatures, clubs and introductions are free." : "Your record, signatures and clubs are free, and introductions will be when they open."} Nobody pays to be found. Companies meet people for free and pay when they hire. The plans are on <Link key="p" href="/pricing" className="font-medium text-[var(--bw-text)] underline underline-offset-4">the pricing page</Link>.</>],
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
    <section id="faq" aria-labelledby="faq-h" className="bw-paper bw-paper-2 scroll-mt-16 py-16 md:py-20">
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
          <p className="mt-4 text-[max(13px,0.875rem)] leading-relaxed text-[var(--bw-muted)]">The signed record of what people actually built.</p>
          <p className="mt-6 text-[max(12px,0.8125rem)] text-[var(--bw-muted)]">© <Year /> Brazework, Inc.</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-12 gap-y-2.5 text-[max(13px,0.875rem)] text-[var(--bw-muted)] sm:grid-cols-3">
          {[["/#kinds", "What counts"], ["/#record", "How it works"], ["/companies", "For companies"], ["/#pilot", "For schools"], ["/pricing", "Pricing"], ["/plus", "Plus"], ["/ai", "Connect your AI"], ["/#pilot", "Start a pilot"], ["/login", "Log in"], ["/signup", "Sign up"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["#site-top", "Back to top"]].map(([h, l]) => (
            <a key={h} href={h} className="hover:text-[var(--bw-text)]">{l}</a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
