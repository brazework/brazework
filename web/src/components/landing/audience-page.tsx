import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { Cta } from "@/components/front/cta";
import { PageFilm } from "@/components/film/page-film";
import { BwSite } from "@/components/home/site";
import { StickyStory, type StoryStep } from "./sticky-story";

// One page for each kind of member (2026-11-27): /for/students, /for/professionals and /for/clubs
// (app/for/*). The same shape everywhere, so the site reads as one story: what it is for you, how
// it goes, what's free, and the rest of Brazework. Since 2026-12-29 each opens on its own film
// (components/film/page-film.tsx): one machine and one true story, then the steps on an iPhone
// (sticky-story.tsx).
// No prices here: /pricing has them.

export type Audience = {
  id: "students" | "professionals" | "clubs";
  title: React.ReactNode;
  lead: string;
  promise: string;
  film: Pick<React.ComponentProps<typeof PageFilm>, "build" | "beats" | "callouts">;
  /** What follows the steps, for this audience only. */
  extra?: React.ReactNode;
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
  { id: "companies", name: "Companies", line: "Interview people about work they’ve really done.", href: "/companies" },
] as const;

export function AudiencePage({ a }: { a: Audience }) {
  return (
    <BwSite>
      <main>
        <PageFilm hid="aud-h" {...a.film} note={a.promise} title={a.title} lead={a.lead} example="Example work and people"
          actions={<>
            <Link href={a.cta.href} className="bw-btn">{a.cta.label} <ArrowRight className="size-4" aria-hidden="true" /></Link>
            {a.second && <Link href={a.second.href} className="bw-btn bw-btn-ghost">{a.second.label}</Link>}
          </>} />

        <section id="story" aria-labelledby="story-h" className="bw-paper bw-paper-2 scroll-mt-20">
          <StickyStory label={a.storyH} steps={a.steps} heading={<h2 id="story-h" className="bw-h2 max-w-[16ch]">{a.storyH}</h2>} />
        </section>

        {a.extra}

        <section aria-labelledby="facts-h" className="bw-paper py-16 md:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <h2 id="facts-h" className="sr-only">Good to know</h2>
            <ul className="pg-three">
              {a.facts.map((f) => <li key={f} className="bw-col flex gap-3 text-[16.5px] leading-relaxed"><Check className="mt-1 size-4 shrink-0 text-[var(--accent-bw)]" aria-hidden="true" />{f}</li>)}
            </ul>
          </div>
        </section>

        <section aria-labelledby="also-h" className="bw-paper pb-20 md:pb-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <h2 id="also-h" className="bw-h2 text-[clamp(1.6rem,3vw,2.2rem)]">Also on Brazework</h2>
            <ul className="aud-doors">
              {ALL.filter((x) => x.id !== a.id).map((x) => (
                <li key={x.id}><Link href={x.href}><strong>{x.name}</strong><span>{x.line}</span><ArrowRight className="size-5" aria-hidden="true" /></Link></li>
              ))}
            </ul>
          </div>
        </section>

        <Cta title={a.close}><Link href={a.cta.href} className="bw-btn bw-btn-light">{a.cta.label} <ArrowRight className="size-4" aria-hidden="true" /></Link></Cta>
      </main>
    </BwSite>
  );
}
