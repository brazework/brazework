"use client";
import { ArrowDown, ArrowRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui";
import { cleanBuild, signupHref } from "@/lib/front-door";
import { cn } from "@/lib/forge";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { OwnView, ProveView, StudentView } from "./journey";
import { EXAMPLES, type Example } from "./journey-data";

// The hero: the product window (landing journey, 2026-11-26; three acts since 2026-11-30). One
// project followed through the three lines of the headline, so the page says what Brazework is in
// the time it takes to read it:
//   Build it: the student logs the milestone under its class or club, with the file that proves it.
//   Prove it: the professor or club officer who saw it verifies it (the braze: their name is joined
//             to the work), and the school counts it.
//   Own it:   it goes everywhere the student does, and a recruiter searching by verified work finds it.
// What the visitor types is the milestone in all three, and the button carries it into sign-up
// (?build=, lib/front-door.ts). Not a learning platform (BRA-8).
//
// The acts are tabs, and the headline's lines are the same steps. They also play as you scroll, the
// braze seam running hot under the tabs: on a laptop the whole hero pins (globals.css .hero-run; RUN
// below is the same query); on a phone or tablet the window alone pins under the nav while the page
// scrolls past it (.hero-rail; RAIL). With reduced motion, or on a short laptop screen, nothing pins:
// the acts are just tabs, and nothing plays by itself. Examples throughout, and the caption says so.

const RUN = "(min-width: 1024px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)";
const RAIL = "(max-width: 1023px) and (prefers-reduced-motion: no-preference)";
function useMedia(q: string) {
  return useSyncExternalStore(
    (f) => { const m = matchMedia(q); m.addEventListener("change", f); return () => m.removeEventListener("change", f); },
    () => matchMedia(q).matches,
    () => false,
  );
}

const CYCLE_MS = 5500;
const VIEWS = [
  { id: "student", line: "Build it.", tab: "Build it", who: "You log it", say: "Log what you built under its class, club or job, with the file that proves it." },
  { id: "verify", line: "Prove it.", tab: "Prove it", who: "They sign it", say: "The person who saw it checks the evidence and signs it with their name. Your school counts it." },
  { id: "everywhere", line: "Own it.", tab: "Own it", who: "It goes with you", say: "One link for LinkedIn, your résumé or any application. Recruiters find you by verified work." },
] as const;

export function Hero() {
  const [typed, setTyped] = useState("");
  const [pick, setPick] = useState<Example["id"]>("arm");
  const [view, setView] = useState(0);
  const [verified, setVerified] = useState(false);
  // The example builds take turns on a timer while the visitor is on the first act (premium pass,
  // 2026-11-27); choosing one or typing stops it for good. Never with reduced motion, off screen or
  // in a hidden tab.
  const [auto, setAuto] = useState(true);
  const still = useReducedMotion();
  const pinned = useMedia(RUN);
  const rail = useMedia(RAIL);
  // What plays the acts as the page scrolls: the whole hero on a laptop, the window's rail on a phone.
  const playing = pinned || rail;
  const run = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  // An act the visitor clicked holds until they scroll the page themselves (wheel, touch or keys).
  // The smooth scroll a click starts can be cut short (another click, a test driver), and wherever
  // it stops must not overrule the click.
  const chosen = useRef(false);
  // The seam under the tabs: written straight to the element on scroll (no re-render), so it follows
  // the page continuously while the act changes only at each stretch.
  const line = useRef<HTMLDivElement>(null);
  const ex = EXAMPLES.find((e) => e.id === pick)!;
  const build = cleanBuild(typed);
  const title = build || ex.milestone;
  const who = (k: number) => (k === 1 ? (ex.kind === "club" ? "The club officer signs it" : "The professor signs it") : k === 0 ? "The student logs it" : VIEWS[k].who);

  // Where the page is in the scroll run picks the act, three equal stretches. The run is the hero on a
  // laptop (its inside sticks at the top) or the rail on a phone (the window sticks under the nav).
  const track = useCallback(() => {
    const el = pinned ? run.current : railRef.current;
    const stick = el?.firstElementChild as HTMLElement | null;
    if (!el || !stick) return null;
    const top0 = parseFloat(getComputedStyle(stick).top) || 0;
    return { el, top0, length: el.offsetHeight - stick.offsetHeight };
  }, [pinned]);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const t = track();
      if (!t) return;
      const p = t.length > 0 ? Math.min(1, Math.max(0, (t.top0 - t.el.getBoundingClientRect().top) / t.length)) : 0;
      // The seam's nodes sit at the middle of each tab; the bead travels from the first to the last.
      line.current?.style.setProperty("--seam", String(1 / 6 + p * (4 / 6)));
      if (chosen.current) return;
      setView(Math.min(VIEWS.length - 1, Math.floor(p * VIEWS.length)));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    // The visitor scrolling by hand hands the act back to the page's position.
    const byHand = () => { chosen.current = false; };
    const SCROLL_KEYS = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "];
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (SCROLL_KEYS.includes(e.key) && !t?.closest("input, textarea, [role=tab], button")) byHand();
    };
    read();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("wheel", byHand, { passive: true });
    addEventListener("touchstart", byHand, { passive: true });
    addEventListener("keydown", onKey);
    addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", onScroll); removeEventListener("wheel", byHand); removeEventListener("touchstart", byHand);
      removeEventListener("keydown", onKey); removeEventListener("resize", onScroll);
    };
  }, [playing, track]);

  // Clicking an act: show it, and while the acts play by scrolling, scroll to its stretch so the page
  // and the act agree.
  const go = useCallback((k: number) => {
    setView(k);
    const t = playing ? track() : null;
    if (!t) return;
    const top = t.el.getBoundingClientRect().top + scrollY - t.top0;
    chosen.current = true;
    scrollTo({ top: top + (t.length * (k + 0.5)) / VIEWS.length, behavior: "smooth" });
  }, [playing, track]);
  const choose = (id: Example["id"]) => { setAuto(false); setPick(id); setVerified(false); };
  const cycling = auto && !still && view === 0 && !typed;
  useEffect(() => {
    if (!cycling) return;
    const t = setInterval(() => {
      const r = run.current?.getBoundingClientRect();
      if (document.hidden || (r && (r.bottom < 0 || r.top > innerHeight))) return;
      setPick((p) => EXAMPLES[(EXAMPLES.findIndex((e) => e.id === p) + 1) % EXAMPLES.length].id);
    }, CYCLE_MS);
    return () => clearInterval(t);
  }, [cycling]);
  const lamp = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
    e.currentTarget.style.setProperty("--lamp", "1");
  };
  const verify = useCallback(() => setVerified(true), []);
  const onKeyTabs = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const k = (view + d + VIEWS.length) % VIEWS.length;
    go(k);
    document.getElementById(`hero-tab-${VIEWS[k].id}`)?.focus();
  };

  const props = (k: number) => ({ ex, title, on: view === k, still, next: () => go(k + 1) });

  return (
    <section id="top" ref={run} aria-labelledby="hero-h" data-pinned={pinned || undefined} data-act={view} className="hero-run relative isolate overflow-clip bg-bg text-text">
      <div className="hero-pin relative isolate flex flex-col justify-center pt-24 pb-12 sm:pt-28 lg:pt-20 lg:pb-6">
        <div aria-hidden="true" className="hero-glow pointer-events-none absolute inset-0 -z-10" />
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-14">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-3 py-1 text-xs text-text-2"><span aria-hidden="true" className="size-1.5 rounded-full bg-brand" /> New: Brazework for schools</p>
            {/* The headline is the three acts. Each line welds as its act plays (globals.css .weld-line);
                clicking a line plays its act (the tabs are the keyboard way in). */}
            <h1 id="hero-h" className="mt-6 text-[clamp(3.6rem,16vw,5.5rem)] leading-[0.9] font-semibold tracking-[-0.055em] lg:text-[clamp(4.75rem,6.6vw,6rem)]">
              {VIEWS.map((v, i) => (
                <span key={v.id} onClick={() => go(i)} className={cn("weld-line", i === 2 && "text-brand")} data-state={i < view ? "done" : i === view ? "hot" : "ahead"}>{v.line}</span>
              ))}
            </h1>
            <p className="mt-6 max-w-[31rem] text-lg leading-relaxed text-muted">Brazework is a record of the work you&apos;ve really done. Each piece is signed by the person who saw it happen: your professor, your club officer or your coworker. Free for students and professionals; schools use it to show off their students&apos; work.</p>

            <div className="mt-8 max-w-[30rem]">
              <label htmlFor="hero-build" className="text-sm font-medium text-text-2">What did you build?</label>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                <input id="hero-build" value={typed} maxLength={300} autoComplete="off" enterKeyHint="go"
                  onChange={(e) => { setAuto(false); setTyped(e.target.value); setVerified(false); if (view !== 0) go(0); }}
                  onKeyDown={(e) => { if (e.key === "Enter" && build) window.location.assign(signupHref("", build)); }}
                  placeholder={ex.milestone} aria-describedby="hero-build-hint" aria-controls="hero-card"
                  className="h-12 w-full min-w-0 rounded-xl border border-line-strong bg-surface px-4 text-[16px] transition outline-none placeholder:text-faint focus:border-brand focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--brand)_16%,transparent)]" />
                <Button href={signupHref("", typed)} size="lg" className="h-12 shrink-0 rounded-xl px-5">Get it verified <ArrowRight className="size-4" /></Button>
              </div>
              <p id="hero-build-hint" className="mt-2.5 text-sm text-faint">Type it and watch it get signed, then go everywhere you do.</p>
            </div>
            <p aria-hidden="true" className="hero-scroll-hint mt-10 hidden items-center gap-2 text-xs text-faint max-lg:mt-6"><ArrowDown className="hero-nudge size-3.5" /> Scroll to follow it</p>
          </div>

          {/* The product window: three acts of one project, the same size, so nothing moves. On a phone
              it rides a rail: it sticks under the nav while the page scrolls the acts past. */}
          <div className="min-w-0">
            <div ref={railRef} data-rail={rail || undefined} className="hero-rail">
            <div className="hero-rail-stick">
            <div onPointerMove={lamp} onPointerLeave={(e) => e.currentTarget.style.setProperty("--lamp", "0")} className="hero-window overflow-hidden rounded-[1.25rem] border border-line bg-surface">
              <div role="tablist" aria-label="Follow one project" onKeyDown={onKeyTabs} className="relative grid grid-cols-3 border-b border-line">
                {VIEWS.map((v, k) => (
                  <button key={v.id} id={`hero-tab-${v.id}`} type="button" role="tab" aria-selected={view === k} aria-controls={`hero-view-${v.id}`} tabIndex={view === k ? 0 : -1} onClick={() => go(k)}
                    data-state={k < view ? "done" : k === view ? "hot" : "ahead"}
                    className="hero-tab relative flex min-w-0 flex-col items-center px-1 pt-3 pb-4 text-center transition-colors">
                    <span className="text-[13px] font-semibold tracking-tight sm:text-[14px]">{v.tab}</span>
                    <span className="mt-0.5 max-w-full truncate text-[11px] sm:text-[12px]">{who(k)}</span>
                  </button>
                ))}
                {/* The braze seam: cooled copper behind, a white-hot bead where the run is, a node per
                    act that glows once the bead has passed it (globals.css .seam). It spans all three
                    columns: a positioned grid child otherwise sizes to one cell. */}
                <div ref={line} aria-hidden="true" data-live={playing || undefined} className="seam col-span-full absolute inset-x-0 bottom-[-1px]" style={playing ? undefined : ({ "--seam": (2 * view + 1) / 6 } as React.CSSProperties)}>
                  <span className="seam-fill" /><span className="seam-head" />
                  {VIEWS.map((v, k) => <span key={v.id} className="seam-node" data-on={k <= view || undefined} style={{ left: `${((2 * k + 1) / 6) * 100}%` }} />)}
                </div>
              </div>
              <div className="hero-body relative">
                {VIEWS.map((v, k) => (
                  <div key={v.id} id={`hero-view-${v.id}`} role="tabpanel" aria-labelledby={`hero-tab-${v.id}`} inert={view !== k}
                    data-dir={k < view ? "past" : k > view ? "ahead" : undefined}
                    className={cn("hero-act absolute inset-0", view === k && "is-on")}>
                    {k === 0 && <StudentView {...props(0)} pick={pick} choose={choose} cycling={cycling} />}
                    {k === 1 && <ProveView key={ex.id} {...props(1)} verified={verified} verify={verify} />}
                    {k === 2 && <OwnView key={ex.id} {...props(2)} />}
                  </div>
                ))}
              </div>
              <div className="flex h-[5.5rem] items-center gap-3 border-t border-line px-4 sm:h-[4.5rem] sm:px-5">
                <p key={view} className="hero-say line-clamp-3 min-w-0 flex-1 text-[13px] leading-snug text-text-2 sm:line-clamp-2">{VIEWS[view].say}</p>
                {view < VIEWS.length - 1 ? (
                  <button type="button" onClick={() => go(view + 1)} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line-strong px-2.5 text-xs font-medium transition hover:bg-hover">Next <ArrowRight className="size-3.5" aria-hidden="true" /></button>
                ) : (
                  <Button href={signupHref("", typed)} size="md" className="h-8 shrink-0 rounded-lg px-3 text-xs">Start yours</Button>
                )}
              </div>
            </div>
            </div>
            </div>
            <p className="mt-3 text-xs text-faint">Example projects and people. Logging, verifying, Add to LinkedIn and the résumé work today; the school and recruiter lines use example data.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
