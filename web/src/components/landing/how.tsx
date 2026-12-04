"use client";
import { Link2, PenLine, Plus } from "lucide-react";
import { useEffect, useRef } from "react";
import { Seal } from "@/components/app/verified-seal";
import { cn } from "@/lib/forge";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { H2 } from "./sections";
import { usePhoneScene, useScrollRun } from "./use-scroll-run";

// How it works: the same three steps for a student, a professional and a club member. Torch, the AI
// built in, has its own section right after (torch.tsx).
// Premium pass (2026-11-27): on a laptop it pins and plays as you scroll (use-scroll-run.ts), beside
// an exploded view of four pieces of work, from a class, a club, a job and a client: they sit in one
// stack as they're logged, come apart to be signed, and close under the record they become
// (globals.css .xv-*). On a phone it's the three steps, one under the other, with nothing hidden: the
// step in the middle of the screen lights up and the braze seam beside them fills as you scroll
// (data-live below; globals.css .how-step). On a phone with scroll timelines (2026-12-01) it's a
// locked deck instead: each step's card slides up over the last (globals.css "Phone scenes"). With
// reduced motion they simply sit there, all lit.
const STEPS = [
  { icon: Plus, title: "Log what you built", body: "A class project, a club build or something you shipped at work. Add a photo, a file or a link. Or tell Torch in one sentence and it writes it up.", sample: <span className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-[13px] text-text-2">Cut the robot arm&apos;s cycle from 9.4 to 7.1 seconds</span> },
  { icon: PenLine, title: "Someone who saw it signs it", body: "Your professor, a club officer, your coworker or a client signs it with their name. They get one email and don't need an account.", sample: <span className="flex flex-wrap gap-1.5">{["Your professor", "Your club", "Your coworker", "A client"].map((x) => <span key={x} className="rounded-full border border-line px-2.5 py-1 text-[12px] text-text-2">{x}</span>)}</span> },
  { icon: Link2, title: "It's yours for good", body: "Each signed piece goes on your record, with one link for LinkedIn, your résumé or any application. Change schools or jobs, and it comes with you.", sample: <span className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2 text-[13px] text-text-2"><Seal size={16} /> Verified by Prof. Dana Ruiz</span> },
];

// Example work and people, one from each place work happens.
const PIECES = [
  { what: "Cut the robot arm's cycle from 9.4 to 7.1 seconds", by: "Prof. Dana Ruiz, ME 482" },
  { what: "Held a hover within 0.3 m in 15 km/h wind", by: "A. Novak, Aerial Robotics Club" },
  { what: "Cut CI from 22 to 9 minutes", by: "R. Okoro, Staff Engineer, Northwind Aero" },
  { what: "Shipped the checkout redesign", by: "J. Park, client" },
];

export function How() {
  const { run, pinned, at, go } = useScrollRun(STEPS.length);
  const still = useReducedMotion();
  // On a phone that plays the scenes, the steps are a locked deck that CSS plays (globals.css "Phone
  // scenes"); elsewhere on a phone, the step crossing the middle of the screen is the step.
  const scene = usePhoneScene();
  const live = !pinned && !still && !scene;
  const items = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    if (!live) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) go(Number((e.target as HTMLElement).dataset.k));
    }, { rootMargin: "-45% 0px -45% 0px" });
    items.current.forEach((m) => m && io.observe(m));
    return () => io.disconnect();
  }, [live, go]);
  return (
    <section id="how" aria-labelledby="how-h" className="scene-phone scene-how scroll-mt-20">
      <div ref={run as React.RefObject<HTMLDivElement>} data-pinned={pinned || undefined} data-step={at} className="story-run xv-run">
        <div className="story-pin scene-pin py-20 md:py-24">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-14">
            <div>
              <h2 id="how-h" className={cn(H2, "scene-arrive")}>How it works</h2>
              <p className="mt-4 max-w-[34rem] text-lg leading-relaxed text-muted">Three steps, the same whether you&apos;re in school, at work or in a club. Anyone can write a great résumé now. A name standing behind your work is much harder to fake.</p>
              <div className="mt-10 flex gap-5 max-lg:gap-4" data-live={live || undefined}>
                <div aria-hidden="true" className={cn("seam-v shrink-0", !live && "max-lg:hidden")} data-live={pinned || undefined}><span className="seam-fill" /><span className="seam-head" /></div>
                <ol className="deck flex min-w-0 flex-1 flex-col gap-2 max-lg:gap-8">
                  {STEPS.map((s, k) => {
                    const open = !pinned || at === k;
                    return (
                      <li key={s.title} ref={(el) => { items.current[k] = el; }} data-k={k} style={{ "--i": k } as React.CSSProperties} data-state={k < at ? "done" : k === at ? "now" : "ahead"} className={cn("how-step deck-card","rounded-2xl transition duration-300 lg:px-4 lg:py-3.5", pinned && at === k && "bg-surface shadow-[var(--shadow-float)]")}>
                        <h3><Step pinned={pinned} pressed={at === k} onClick={() => go(k)} className="flex w-full items-center gap-3 text-left">
                          <span aria-hidden="true" className={cn("how-num grid size-7 shrink-0 place-items-center rounded-full font-mono text-[12px] font-semibold transition-colors", !pinned || at >= k ? "bg-accent text-on-accent" : "border border-line-strong text-faint")}>{k + 1}</span>
                          <span className={cn("text-lg font-semibold tracking-tight transition-colors", !pinned || at === k ? "text-text" : at > k ? "text-text-2" : "text-faint")}>{s.title}</span>
                        </Step></h3>
                        <div className={cn("grid transition-[grid-template-rows,opacity] duration-500", open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                          <div className="overflow-hidden">
                            <p className="pt-2.5 pl-10 text-[15px] leading-relaxed text-muted">{s.body}</p>
                            <div aria-hidden="true" className="flex pt-4 pl-10">{s.sample}</div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>

            {/* The exploded view (laptop): four signed pieces and the record they close into. */}
            <figure aria-hidden="true" className="xv-stage relative mx-auto hidden h-[26rem] w-full max-w-[34rem] lg:block">
              <div className="xv-assembly absolute top-1/2 left-1/2">
                {PIECES.map((c, i) => (
                  <div key={c.what} className="xv-card" style={{ "--i": i } as React.CSSProperties}>
                    <p className="text-[14px] leading-snug font-semibold">{c.what}</p>
                    <p className="mt-2.5 flex items-center gap-1.5 text-[12px] text-muted">
                      <span className="xv-seal inline-flex"><Seal size={14} /></span>
                      <span className="truncate">Signed by {c.by}</span>
                    </p>
                  </div>
                ))}
                <div className="xv-card xv-cover" style={{ "--i": PIECES.length } as React.CSSProperties}>
                  <p className="text-[12px] text-muted">Maya Chen&apos;s record</p>
                  <p className="mt-1 text-[16px] font-semibold tracking-tight">4 pieces of work, each signed</p>
                  <p className="mt-2 font-mono text-[12px] text-brand">brazework.com/v/8f2k4q</p>
                </div>
              </div>
              <figcaption className="absolute right-0 bottom-0 text-xs text-faint">Example work and people</figcaption>
            </figure>
          </div>
        </div>
      </div>

    </section>
  );
}

// A step's title is a button only while the section plays (it scrolls there); otherwise it's text.
function Step({ pinned, pressed, onClick, className, children }: { pinned: boolean; pressed: boolean; onClick: () => void; className: string; children: React.ReactNode }) {
  return pinned
    ? <button type="button" aria-pressed={pressed} onClick={onClick} className={className}>{children}</button>
    : <span className={className}>{children}</span>;
}
