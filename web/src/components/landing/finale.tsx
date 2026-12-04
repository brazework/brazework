"use client";
import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import { Seal } from "@/components/app/verified-seal";
import { Button } from "@/components/ui";
import { cleanBuild, signupHref } from "@/lib/front-door";
import { cn } from "@/lib/forge";

// The end of the story (landing story, 2026-12-01): the hero's three lines again, now all welded,
// and the same box, so whoever read this far starts their own with what they built (?build=, as the
// hero does; lib/front-door.ts). It's a scroll-locked scene (globals.css .scene-finale): the seam runs
// hot across the top, each line welds in turn from an outline, the seal comes down and the box rises.
// Schools have the pilot form just above.

const FACTS = ["Free for students and professionals", "The person who signs never needs an account", "Yours for good, wherever you go next"];

export function Finale() {
  const [typed, setTyped] = useState("");
  const build = cleanBuild(typed);
  return (
    <section id="start" aria-labelledby="start-h" className="scene scene-finale relative isolate">
      <div className="scene-pin relative isolate overflow-hidden py-20 md:py-28">
      <div aria-hidden="true" className="hero-glow pointer-events-none absolute inset-0 -z-10" />
      <div aria-hidden="true" className="absolute inset-x-0 top-0"><div className="finale-seam seam"><span className="seam-fill" /><span className="seam-head" /></div></div>
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-5 text-center sm:px-6">
        <Seal size={44} className="finale-seal" />
        <h2 id="start-h" className="mt-6 text-[clamp(2.75rem,11vw,5rem)] leading-[0.92] font-semibold tracking-[-0.055em]">
          {["Build it.", "Prove it.", "Own it."].map((l, i) => <span key={l} className={cn("finale-line mx-auto block w-fit", i === 2 && "text-brand")} style={{ "--i": i } as React.CSSProperties}>{l}</span>)}
        </h2>
        <p className="scene-rise mt-6 max-w-[30rem] text-lg leading-relaxed text-muted">Start with one sentence about what you built. Ask the person who saw it to sign, and it&apos;s yours for good.</p>
        <form action="/signup" onSubmit={(e) => { e.preventDefault(); window.location.assign(signupHref("", build)); }} className="scene-rise mt-8 w-full max-w-[32rem] text-left">
          <label htmlFor="start-build" className="text-sm font-medium text-text-2">What did you build?</label>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <input id="start-build" name="build" value={typed} maxLength={300} autoComplete="off" enterKeyHint="go" onChange={(e) => setTyped(e.target.value)}
              placeholder="A class project, a club build, something you shipped"
              className="h-12 w-full min-w-0 rounded-xl border border-line-strong bg-surface px-4 text-[16px] transition outline-none placeholder:text-faint focus:border-brand focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--brand)_16%,transparent)]" />
            <Button type="submit" size="lg" className="h-12 shrink-0 rounded-xl px-5">Get it verified <ArrowRight className="size-4" /></Button>
          </div>
        </form>
        <ul className="scene-rise mt-7 flex flex-col items-center gap-x-6 gap-y-2 text-sm text-muted sm:flex-row sm:flex-wrap sm:justify-center">
          {FACTS.map((f) => <li key={f} className="inline-flex items-center gap-1.5"><Check className="size-4 text-ok" aria-hidden="true" />{f}</li>)}
        </ul>
      </div>
      </div>
    </section>
  );
}
