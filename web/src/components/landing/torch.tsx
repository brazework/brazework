"use client";
import { ArrowRight, ArrowUp, Check, FileText, SquarePen, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Ember } from "@/components/ember/ember";
import { DESKTOP_MOTION, usePin } from "@/components/home/use-pin";
import { IPhone } from "./iphone";
import { Screen } from "./screens";

// The native Torch flow with example data. On mobile, only the reader advances the demo.
const CASES = {
  class: { chip: "A class project", said: "We got the rover planner to 48 of 50 goals in the yard, no collisions", title: "Planner reached 48 of 50 goals in the cluttered yard, with no collisions", where: "CS 485 Mobile Robotics, Lab 4", proof: "yard-run-12.mcap", signer: "Prof. Iyer", why: "Your CS 485 professor. She ran the yard test with your team." },
  club: { chip: "A club build", said: "Our quad held position in 15 km/h wind, six flights", title: "Held position within 0.3 m in 15 km/h wind over 6 test flights", where: "Aerial Robotics Club", proof: "hover-flights.bbl", signer: "A. Novak", why: "President of Aerial Robotics. Ran the flight tests." },
  work: { chip: "Something from work", said: "Shipped the CI cache, builds went from 22 to 9 minutes", title: "Cut CI from 22 to 9 minutes with a shared build cache", where: "Northwind Aero, private until you choose", proof: "ci-before-after.png", signer: "R. Okoro", why: "Staff engineer on your team. Reviewed the change." },
} as const;
type Case = keyof typeof CASES;
type Answer = "" | "review" | "yes" | "later" | "signed";

export function Torch() {
  const [pick, setPick] = useState<Case>("class");
  const [answer, setAnswer] = useState<Answer>("");
  const c = CASES[pick];
  const choose = (k: Case) => { setPick(k); setAnswer(""); };
  const steps = [
    { title: "Tell it in one sentence", body: "However you'd say it to a friend. If something's missing, Torch asks." },
    { title: "It writes it up", body: "A clear milestone with the proof attached, filed under the right class, club or job." },
    { title: "It finds who should sign", body: "Someone who saw it happen. Torch suggests them and says why; you choose." },
    { title: "Nothing is saved until you say yes", body: "Review the milestone and choose whether to ask for a signature. Torch never signs or posts for you." },
  ];

  const { ref, playing, step: at, go } = usePin(steps.length, DESKTOP_MOTION, 5200);

  return (
    <section id="torch" ref={ref as React.RefObject<HTMLElement>} aria-labelledby="torch-h" className="pin bw-paper bw-paper-2" data-playing={playing || undefined} data-step={at}>
      <div className="pin-stage flex items-center">
        <div className="relative mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-4 px-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-16">
          <div className="min-w-0">
            <p className="flex items-center gap-2.5 text-[14px] text-[var(--bw-muted)]"><Ember mood="happy" size={28} label="Torch" />Torch, the AI built in</p>
            <h2 id="torch-h" className="bw-h2 mt-3 max-w-[18ch] lg:mt-5">Torch does the busywork. You say yes.</h2>
            <p className="mt-4 max-w-[28rem] text-[16.5px] leading-relaxed text-[var(--bw-muted)]">Tell it what you did and it writes it up, finds who should sign and waits for your yes. It also plans your week and can start a club or study group for you.</p>
            <div role="group" aria-label="Try it with" className="bw-chips mt-4 lg:mt-7">
              {(Object.keys(CASES) as Case[]).map((k) => (
                <button key={k} type="button" aria-pressed={pick === k} onClick={() => choose(k)} className="bw-chip">{CASES[k].chip}</button>
              ))}
            </div>
            <ol className="bw-view-steps mt-6 flex flex-col gap-1 lg:mt-8" aria-label="From one sentence to a yes">
              {steps.map((s, k) => (
                <li key={s.title} data-k={k} data-state={k === at ? "now" : k < at ? "done" : "ahead"}>
                  <h3 className="text-[17px] tracking-[-0.01em]">
                    <button type="button" onClick={() => go(k)} aria-current={k === at ? "step" : undefined} className="flex w-full items-center gap-3 text-left"><span aria-hidden="true" className="bw-step-n">{k + 1}</span>{s.title}</button>
                  </h3>
                  <div className="bw-view-body pl-9"><div className="overflow-hidden"><p className="pt-1 text-[14.5px] leading-relaxed text-[var(--bw-muted)]">{s.body}</p></div></div>
                </li>
              ))}
            </ol>
            <Link href="/ai" className="bw-link mt-6 inline-flex items-center gap-1.5 text-[15px] font-medium max-lg:hidden">Use it from Claude or ChatGPT <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div>

          <div className="bw-torch-stage relative flex min-w-0 flex-col items-center">
            <span aria-hidden="true" className="bw-torch-halo" />
            <IPhone label={`Torch, from one sentence to a saved milestone: ${c.chip.toLowerCase()} (example)`} className="bw-torch-phone">
              <div className="iphone-page is-on"><Thread key={pick} c={c} at={at} answer={answer} setAnswer={setAnswer} /></div>
            </IPhone>
            <span aria-hidden="true" className="bw-torch-floor" />
            <p className="mt-2 text-[12px] text-[var(--bw-muted)]">Interactive example</p>
            <Link href="/ai" className="bw-link mt-5 inline-flex items-center gap-1.5 text-[14px] font-medium lg:hidden">Use it from Claude or ChatGPT <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Thread({ c, at, answer, setAnswer }: { c: (typeof CASES)[Case]; at: number; answer: Answer; setAnswer: (a: Answer) => void }) {
  const focusTarget = useRef<HTMLElement | null>(null);
  const moveFocus = useRef(false);
  const rememberFocusTarget = (element: HTMLElement | null) => { focusTarget.current = element; };
  const respond = (next: Answer) => {
    moveFocus.current = true;
    setAnswer(next);
  };
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    focusTarget.current?.focus({ preventScroll: true });
  }, [answer]);

  if (at === 3 && answer === "signed") {
    return (
      <Screen title="Record" sub="Example data" className="flex flex-col gap-3">
        <div className="forge-band forge-calm relative isolate overflow-hidden rounded-2xl p-4">
          <div aria-hidden="true" className="forge-heat" />
          <p className="relative text-[12px] text-[#f3c9a8]">Signed results</p>
          <p className="relative mt-1 text-3xl tabular-nums text-white">1</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-3 text-[13px]">
          <p className="font-semibold">{c.title}</p>
          <p className="mt-2 text-ok">Signed by {c.signer}</p>
          <p className="mt-2 text-[11px] text-muted">A public signed result can be shared from Record. This is an example.</p>
        </div>
        <button type="button" ref={rememberFocusTarget} onClick={() => respond("yes")} className="min-h-11 self-start rounded-xl border border-line px-3 text-[13px]">Return to Torch</button>
      </Screen>
    );
  }
  if (at === 3 && answer === "review") {
    return (
      <div className="flex h-full flex-col px-3.5 pt-[50px] pb-8">
        <div className="flex min-h-11 items-center justify-between gap-1.5 text-[12px]">
          <button type="button" ref={rememberFocusTarget} onClick={() => respond("")} className="min-h-11 rounded-full bg-surface-2 px-2.5">Cancel</button>
          <p className="font-semibold">Add a milestone</p>
          <button type="button" onClick={() => respond("yes")} className="min-h-11 rounded-full bg-accent px-2.5 font-semibold text-on-accent">Ask to sign</button>
        </div>
        <div className="mt-5 rounded-2xl border border-line bg-surface text-[13px]">
          <p className="border-b border-line p-3 font-semibold">{c.title}</p>
          <p className="flex items-center gap-2 p-3"><FileText className="size-3.5 text-faint" aria-hidden="true" />{c.proof}</p>
        </div>
        <p className="mt-2 px-2 text-[11px] text-muted">Whoever signs looks at the evidence first.</p>
        <p className="mt-5 px-2 text-[11px] text-muted">Who saw it</p>
        <div className="mt-2 rounded-2xl border border-line bg-surface p-3 text-[13px]">
          <p>A person who saw it</p>
          <p className="mt-1 text-muted">{c.signer}</p>
        </div>
        <div className="mt-5 flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface p-3 text-[12px]">
          <p>Show on my profile once it&apos;s signed</p>
          <span aria-hidden="true" className="flex h-5 w-9 shrink-0 items-center rounded-full bg-surface-2 p-0.5"><span className="size-4 rounded-full bg-surface shadow-sm" /></span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col px-3.5 pt-[50px] pb-8">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center py-2">
        <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-surface-2"><X className="size-4" /></span>
        <p className="text-[14px] font-semibold">Torch</p>
        <span aria-hidden="true" className="grid size-8 place-items-center justify-self-end rounded-full bg-surface-2"><SquarePen className="size-3.5" /></span>
      </div>
      <div className="flex flex-col gap-3 pt-3">
        <p className="ml-auto max-w-[86%] rounded-[20px] bg-surface-2 px-3 py-2 text-[13px] leading-snug">{c.said}</p>
        <div className="flex items-start gap-2">
          <span className="shrink-0"><Ember mood="happy" size={22} /></span>
          <div className="min-w-0 space-y-2 text-[13px] leading-snug">
            {at === 0 ? <p>What evidence can you attach to show the result?</p> : (
              <div className="rounded-2xl border border-line bg-surface p-2.5">
                <p className="font-semibold">{c.title}</p>
                <p className="mt-1.5 text-[11px] text-muted">{c.where}</p>
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted"><FileText className="size-3" aria-hidden="true" />{c.proof}</p>
              </div>
            )}
            {at >= 2 && <p><strong className="font-semibold">{c.signer}</strong> could sign it. <span className="text-muted">{c.why}</span></p>}
            {at === 3 && !answer && (
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" ref={rememberFocusTarget} onClick={() => respond("review")} className="min-h-11 rounded-xl bg-accent px-3 text-[12px] font-semibold text-on-accent">Review result</button>
                <button type="button" onClick={() => respond("later")} className="min-h-11 px-1 text-[12px] text-muted">Not now</button>
              </div>
            )}
            {at === 3 && answer && (
              <>
                <p role="status" tabIndex={answer === "later" ? -1 : undefined} ref={answer === "later" ? rememberFocusTarget : undefined} className="flex items-start gap-1.5 text-[11px] text-muted">
                  {answer === "yes" ? <><Check className="mt-px size-3.5 shrink-0 text-ok" aria-hidden="true" />Saved as yours, and {c.signer} was asked to sign. (An example: nothing is sent from this page.)</> : <>Kept as a draft. Nothing was saved or sent.</>}
                </p>
                {answer === "yes" && <button type="button" ref={rememberFocusTarget} onClick={() => respond("signed")} className="min-h-11 rounded-xl border border-line px-3 text-[12px] font-medium">See signed example</button>}
              </>
            )}
          </div>
        </div>
      </div>
      <div aria-hidden="true" className="mt-auto flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-3 py-2 text-[11px] text-muted">
        Ask Torch, or tell it what you did…
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-2"><ArrowUp className="size-3.5" /></span>
      </div>
    </div>
  );
}
