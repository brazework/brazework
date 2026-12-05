import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { PageHero } from "@/components/home/page-hero";
import { BwSite } from "@/components/home/site";
import { StickyStory, type StoryStep } from "./sticky-story";
import { Tilt } from "./tilt";

// One page for each kind of member (2026-11-27): /for/students, /for/professionals and /for/clubs
// (app/for/*). The same shape everywhere, so the site reads as one story: what it is for you, how
// it goes (a scroll story, sticky-story.tsx, phone first), what's free, and the rest of Brazework.
// /schools is the fourth, longer page for the people who buy. No prices here: /pricing has them.

export type Audience = {
  id: "students" | "professionals" | "clubs";
  title: React.ReactNode;
  lead: string;
  promise: string;
  cta: { label: string; href: string };
  second?: { label: string; href: string };
  storyH: string;
  steps: StoryStep[];
  facts: string[];
  close: string;
};

const ALL = [
  { id: "students", name: "Students", line: "Keep signed class projects, research and club contributions after graduation.", href: "/for/students" },
  { id: "professionals", name: "Professionals", line: "Document what you shipped and get it signed by a coworker or client.", href: "/for/professionals" },
  { id: "clubs", name: "Clubs", line: "Organize your club and give members credit for their contributions.", href: "/for/clubs" },
  { id: "schools", name: "Schools", line: "Showcase verified student work and let sponsors sign results by email.", href: "/schools" },
] as const;

export function AudiencePage({ a }: { a: Audience }) {
  return (
    <BwSite>
      <main>
        <PageHero hid="aud-h" kicker={a.promise} title={a.title} lead={a.lead}
          actions={<>
            <Link href={a.cta.href} className="bw-btn">{a.cta.label} <ArrowRight className="size-4" aria-hidden="true" /></Link>
            {a.second && <Link href={a.second.href} className="bw-btn bw-btn-ghost">{a.second.label}</Link>}
          </>} />

        <section id="story" aria-labelledby="story-h" className="bw-paper bw-paper-2 scroll-mt-20">
          <StickyStory label={a.storyH} steps={a.steps} heading={<h2 id="story-h" className="bw-h2 max-w-[16ch]">{a.storyH}</h2>} />
        </section>

        <section aria-labelledby="facts-h" className="bw-paper py-16 md:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <h2 id="facts-h" className="sr-only">Good to know</h2>
            <ul className="reveal grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-3">
              {a.facts.map((f) => <li key={f} className="text-[17px] leading-relaxed text-text-2">{f}</li>)}
            </ul>
          </div>
        </section>

        <section aria-labelledby="also-h" className="bw-paper pb-20 md:pb-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <h2 id="also-h" className="bw-h2 text-[clamp(1.6rem,3vw,2.2rem)]">Find Brazework for your team</h2>
            <ul className="reveal mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {ALL.filter((x) => x.id !== a.id).map((x) => (
                <Tilt as="li" key={x.id} className="rounded-2xl border border-line bg-surface">
                  <Link href={x.href} className="flex h-full flex-col p-5">
                    <span className="flex items-center justify-between text-lg font-semibold tracking-tight">{x.name}<ArrowRight className="size-4 text-faint" aria-hidden="true" /></span>
                    <span className="mt-1.5 text-[15px] leading-relaxed text-muted">{x.line}</span>
                  </Link>
                </Tilt>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="close-h" className="bw-paper bw-paper-2 py-20 md:py-28">
          <div className="reveal mx-auto flex max-w-6xl flex-col items-start gap-6 px-5 sm:px-6 md:flex-row md:items-center md:justify-between">
            <h2 id="close-h" className="bw-h2 max-w-[22ch]">{a.close}</h2>
            <Link href={a.cta.href} className="bw-btn w-full sm:w-auto">{a.cta.label} <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div>
        </section>
      </main>
    </BwSite>
  );
}
