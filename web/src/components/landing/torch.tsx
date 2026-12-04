"use client";
import { ArrowRight, Check, FileText } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Seal } from "@/components/app/verified-seal";
import { Ember } from "@/components/ember/ember";
import { PIN_QUERY, usePin } from "@/components/home/use-pin";
import { cn } from "@/lib/forge";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { IPhone, type Island } from "./iphone";
import { Bubble, Chat, Face } from "./screens";

// Torch, the AI built in (landing, 2026-11-27; a scene since 2026-12-03): one conversation on a
// real iPhone (iphone.tsx). The section locks like the scenes around it, and scrolling plays the
// story: one sentence in, a write-up out, who should sign it, and nothing saved until you say yes
// (the last message's buttons answer). Torch types before each reply, and the Dynamic Island shows
// what it's doing and springs open when something is saved. The steps sit beside the iPhone on a
// laptop and under it on a phone; each is a button, so it reads the same with reduced motion.
// Scripted examples: nothing on this page calls the AI or saves anything. Torch never signs and
// never acts on its own.

const CASES = {
  class: { chip: "A class project", said: "We got the rover planner to 48 of 50 goals in the yard, no collisions", title: "Planner reached 48 of 50 goals in the cluttered yard, with no collisions", where: "CS 485 Mobile Robotics, Lab 4", proof: "yard-run-12.mcap", signer: "Prof. Iyer", why: "Your CS 485 professor. She ran the yard test with your team." },
  club: { chip: "A club build", said: "Our quad held position in 15 km/h wind, six flights", title: "Held position within 0.3 m in 15 km/h wind over 6 test flights", where: "Aerial Robotics Club", proof: "hover-flights.bbl", signer: "A. Novak", why: "President of Aerial Robotics. Ran the flight tests." },
  work: { chip: "Something from work", said: "Shipped the CI cache, builds went from 22 to 9 minutes", title: "Cut CI from 22 to 9 minutes with a shared build cache", where: "Northwind Aero, private until you choose", proof: "ci-before-after.png", signer: "R. Okoro", why: "Staff engineer on your team. Reviewed the change." },
} as const;
type Case = keyof typeof CASES;
type Answer = "" | "yes" | "later";

// Torch's side of the thread: its little ember beside each reply.
function TorchSays({ children, typing }: { children?: React.ReactNode; typing?: boolean }) {
  return (
    <div className="bubble-in flex items-end gap-1.5" style={{ "--from-x": "left" } as React.CSSProperties}>
      <Ember mood={typing ? "thinking" : "happy"} size={18} />
      {typing ? (
        <span aria-label="Torch is typing" className="inline-flex h-8 items-center gap-1 rounded-[18px] rounded-bl-[5px] bg-surface-2 px-3"><span className="island-dots text-faint"><i /><i /><i /></span></span>
      ) : <div className="min-w-0 flex-1">{children}</div>}
    </div>
  );
}

const ember = <span className="island-ember" />;
const dots = <span className="island-dots"><i /><i /><i /></span>;

export function Torch() {
  const [pick, setPick] = useState<Case>("class");
  const [answer, setAnswer] = useState<Answer>("");
  // How far Torch has answered: a reply shows after a short "typing" beat the first time its step
  // comes up, and at once after that (or with reduced motion).
  const [ready, setReady] = useState(0);
  const still = useReducedMotion();
  const c = CASES[pick];
  const choose = (k: Case) => { setPick(k); setAnswer(""); };

  const islandAt = (k: number): Island | null => {
    if (k === 1) return { lead: ember, trail: dots };
    if (k === 2) return { lead: ember, trail: "1 match" };
    if (k === 3 && answer === "yes") return { lead: <Seal size={20} />, title: "Saved to your record", sub: `${c.signer} was asked to sign`, trail: "Sent" };
    if (k === 3 && answer === "later") return { lead: ember, title: "Kept as a draft", sub: "Nothing was saved or sent", trail: "Draft" };
    if (k === 3) return { lead: ember, trail: "Your call" };
    return null;
  };
  const steps = [
    { title: "Tell it in one sentence", body: "However you'd say it to a friend. If something's missing, Torch asks.", island: islandAt(0) },
    { title: "It writes it up", body: "A clear milestone with the proof attached, filed under the right class, club or job.", island: islandAt(1) },
    { title: "It finds who should sign", body: "Someone who saw it happen. Torch suggests them and says why; you choose.", island: islandAt(2) },
    { title: "Nothing is saved until you say yes", body: "Torch never signs anything and never posts on its own. Try it: the buttons answer.", island: islandAt(3) },
  ];

  const { ref, pinned, step: at, go } = usePin(steps.length, `${PIN_QUERY} and ((min-width: 1024px) or (min-height: 700px))`);
  const island = steps[at].island;

  return (
    <section id="torch" ref={ref as React.RefObject<HTMLElement>} aria-labelledby="torch-h" className="pin bw-paper bw-paper-2" style={{ "--steps": steps.length } as React.CSSProperties} data-pinned={pinned || undefined} data-step={at}>
      <div className="pin-stage flex items-center">
        <div className="relative mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-4 px-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-16">
          <div className="min-w-0">
            <p className="flex items-center gap-2.5 text-[14px] text-[var(--bw-muted)]"><Ember mood="happy" size={28} label="Torch" />Torch, the AI built in</p>
            <h2 id="torch-h" className="bw-h2 mt-3 max-w-[18ch] lg:mt-5">Torch does the busywork. You say yes.</h2>
            <p className="mt-4 max-w-[28rem] text-[16.5px] leading-relaxed text-[var(--bw-muted)] max-lg:hidden">Tell it what you did and it writes it up, finds who should sign and waits for your yes. It also plans your week and can start a club or study group for you.</p>
            <div role="group" aria-label="Try it with" className="bw-chips mt-4 lg:mt-7">
              {(Object.keys(CASES) as Case[]).map((k) => (
                <button key={k} type="button" aria-pressed={pick === k} onClick={() => choose(k)} className="bw-chip">{CASES[k].chip}</button>
              ))}
            </div>
            {/* The four steps: all of them on a laptop, the one being read under the iPhone on a phone. */}
            <ol className="bw-view-steps mt-8 flex flex-col gap-1 max-lg:hidden" aria-label="From one sentence to a yes">
              {steps.map((s, k) => (
                <li key={s.title} data-k={k} data-state={k === at ? "now" : k < at ? "done" : "ahead"}>
                  <h3 className="text-[17px] tracking-[-0.01em]">
                    <button type="button" onClick={() => go(k)} className="flex w-full items-center gap-3 text-left"><span aria-hidden="true" className="bw-step-n">{k + 1}</span>{s.title}</button>
                  </h3>
                  <div className="bw-view-body pl-9"><div className="overflow-hidden"><p className="pt-1 text-[14.5px] leading-relaxed text-[var(--bw-muted)]">{s.body}</p></div></div>
                </li>
              ))}
            </ol>
            <Link href="/ai" className="bw-link mt-6 inline-flex items-center gap-1.5 text-[15px] font-medium max-lg:hidden">Use it from Claude or ChatGPT <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div>

          <div className="bw-torch-stage relative flex min-w-0 flex-col items-center">
            <span aria-hidden="true" className="bw-torch-halo" />
            <IPhone label={`Torch, from one sentence to a saved milestone: ${c.chip.toLowerCase()} (example)`} island={island} islandKey={`${at}:${island?.title ?? ""}`} className="bw-torch-phone">
              <div className="iphone-page is-on"><Thread key={pick} c={c} at={at} ready={still ? 3 : ready} onTyped={setReady} answer={answer} setAnswer={setAnswer} /></div>
            </IPhone>
            <span aria-hidden="true" className="bw-torch-floor" />
            {/* On a phone: the step being read, under the iPhone, with a dot per step. */}
            <div className="mt-4 w-full max-w-[22rem] text-center lg:hidden" aria-live="polite">
              <p className="text-[17px] leading-snug tracking-[-0.01em]">{steps[at].title}</p>
              <p className="mt-1 text-[14px] leading-relaxed text-[var(--bw-muted)]">{steps[at].body}</p>
              <div className="mt-1 flex justify-center">
                {steps.map((s, k) => (
                  <button key={s.title} type="button" aria-label={`Step ${k + 1}: ${s.title}`} aria-current={k === at ? "step" : undefined} onClick={() => go(k)} className="grid h-11 min-w-11 place-items-center px-1">
                    <span aria-hidden="true" className={cn("block h-1.5 rounded-full transition-all duration-500", k === at ? "w-6 bg-[var(--bw-text)]" : "w-1.5 bg-[var(--bw-hair)]")} />
                  </button>
                ))}
              </div>
              <Link href="/ai" className="bw-link mt-3 inline-flex items-center gap-1.5 text-[14px] font-medium">Use it from Claude or ChatGPT <ArrowRight className="size-4" aria-hidden="true" /></Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// The conversation up to the step being read. A reply Torch hasn't given yet shows as typing for a
// beat, then arrives; scrolling back takes the later messages away again.
function Thread({ c, at, ready, onTyped, answer, setAnswer }: { c: (typeof CASES)[Case]; at: number; ready: number; onTyped: (k: number) => void; answer: Answer; setAnswer: (a: Answer) => void }) {
  const typing = at > ready;
  useEffect(() => {
    if (!typing) return;
    const t = window.setTimeout(() => onTyped(at), 650);
    return () => window.clearTimeout(t);
  }, [typing, at, onTyped]);
  const said = (k: number) => at > k || (at === k && !typing);
  return (
    <Chat face={<Ember mood="happy" size={30} />} name="Torch">
      <Bubble me className="bubble-in">{c.said}</Bubble>
      <TorchSays><Bubble>Nice. Do you have the file that shows it?</Bubble></TorchSays>
      <Bubble me className="bubble-in"><span className="inline-flex items-center gap-1.5"><FileText className="size-3.5" aria-hidden="true" />{c.proof}</span></Bubble>
      {at >= 1 && (said(1) ? (
        <TorchSays>
          <div className="rounded-[18px] rounded-bl-[5px] border border-line bg-surface p-3 shadow-[var(--shadow)]">
            <p className="text-[10.5px] text-faint">{c.where}</p>
            <p className="mt-1 text-[13.5px] leading-snug font-semibold">{c.title}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-muted"><FileText className="size-3" aria-hidden="true" />{c.proof}</p>
          </div>
        </TorchSays>
      ) : <TorchSays typing />)}
      {at >= 2 && (said(2) ? (
        <TorchSays>
          <div className="flex items-start gap-2 rounded-[18px] rounded-bl-[5px] bg-surface-2 px-3 py-2.5 text-[12.5px] leading-snug">
            <Face name={c.signer} />
            <span className="min-w-0"><span className="block font-semibold">{c.signer} should sign it</span><span className="block text-muted">{c.why}</span></span>
          </div>
        </TorchSays>
      ) : <TorchSays typing />)}
      {at >= 3 && (said(3) ? (
        <>
          <TorchSays>
            <Bubble className="max-w-full">Save “{c.title}” and ask {c.signer} to sign it?</Bubble>
            {answer === "" && (
              <div className="mt-2 flex gap-1.5">
                <button type="button" onClick={() => setAnswer("yes")} className="inline-flex h-8 items-center gap-1 rounded-lg bg-accent px-3 text-[12px] font-semibold text-on-accent active:scale-95">Yes, save it</button>
                <button type="button" onClick={() => setAnswer("later")} className="inline-flex h-8 items-center rounded-lg border border-line-strong px-3 text-[12px] active:scale-95">Not yet</button>
              </div>
            )}
          </TorchSays>
          {answer && <Bubble me className="bubble-in">{answer === "yes" ? "Yes, save it" : "Not yet"}</Bubble>}
          {answer && (
            <p role="status" className="bubble-in flex items-start gap-1.5 self-center rounded-xl bg-surface-2/70 px-2.5 py-1.5 text-center text-[11px] text-muted">
              {answer === "yes" ? <><Check className="mt-px size-3.5 shrink-0 text-ok" aria-hidden="true" />Saved as yours, and {c.signer} was asked to sign. (An example: nothing is sent from this page.)</> : <>Kept as a draft. Nothing was saved or sent.</>}
            </p>
          )}
        </>
      ) : <TorchSays typing />)}
    </Chat>
  );
}
