"use client";
import { ArrowRight, Check, FileText } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Seal } from "@/components/app/verified-seal";
import { Ember } from "@/components/ember/ember";
import { cn } from "@/lib/forge";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import type { Island } from "./iphone";
import { H2 } from "./sections";
import { Bubble, Chat, Face } from "./screens";
import { StickyStory } from "./sticky-story";

// Torch, the AI built in (landing, 2026-11-27): try it by scrolling. Pick a class project, a club
// build or something from work, then scroll: one sentence in, a write-up out, who should sign it,
// and nothing saved until you say yes (the last message's buttons answer). Since 2026-12-01 it's one
// conversation on a real iPhone (iphone.tsx) that grows as you scroll, Torch typing before each
// reply, while the Dynamic Island shows what it's doing and springs open when something is saved.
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

  const island = (k: number): Island | null => {
    if (k === 1) return { lead: ember, trail: dots };
    if (k === 2) return { lead: ember, trail: "1 match" };
    if (k === 3 && answer === "yes") return { lead: <Seal size={20} />, title: "Saved to your record", sub: `${c.signer} was asked to sign`, trail: "Sent" };
    if (k === 3 && answer === "later") return { lead: ember, title: "Kept as a draft", sub: "Nothing was saved or sent", trail: "Draft" };
    if (k === 3) return { lead: ember, trail: "Your call" };
    return null;
  };
  const steps = [
    { title: "Tell it in one sentence", body: "However you'd say it to a friend. If something's missing, Torch asks.", island: island(0) },
    { title: "It writes it up", body: "A clear milestone with the proof attached, filed under the right class, club or job.", island: island(1) },
    { title: "It finds who should sign", body: "Someone who saw it happen. Torch suggests them and says why; you choose.", island: island(2) },
    { title: "Nothing is saved until you say yes", body: "Torch never signs anything and never posts on its own. Try it: the buttons answer.", island: island(3) },
  ];

  return (
    <section id="torch" aria-labelledby="torch-h" className="scroll-mt-20 border-y border-line py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="flex items-center gap-3"><Ember mood="happy" size={40} label="Torch" /><span className="text-sm text-muted">Torch, the AI built in</span></div>
        <h2 id="torch-h" className={cn(H2, "mt-5 max-w-[20ch]")}>Torch does the busywork. You say yes.</h2>
        <p className="mt-4 max-w-[40rem] text-lg leading-relaxed text-muted">Tell it what you did and it writes it up, finds who should sign and waits for your yes. It also plans your week and can start a club or study group for you.</p>
        <div role="group" aria-label="Try it with" className="mt-7 flex flex-wrap gap-2">
          {(Object.keys(CASES) as Case[]).map((k) => (
            <button key={k} type="button" aria-pressed={pick === k} onClick={() => choose(k)}
              className={cn("h-10 rounded-lg border px-4 text-[14px] transition active:scale-95", pick === k ? "border-transparent bg-accent text-on-accent" : "border-line-strong text-text-2 hover:bg-hover")}>
              {CASES[k].chip}
            </button>
          ))}
        </div>
        <div className="mt-6 lg:mt-2">
          <StickyStory label={`Torch, from one sentence to a saved milestone: ${c.chip.toLowerCase()} (example)`} steps={steps}
            screen={(at) => <Thread key={pick} c={c} at={at} ready={still ? 3 : ready} onTyped={setReady} answer={answer} setAnswer={setAnswer} />} />
        </div>
        <Link href="/ai" className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-text underline-offset-4 hover:underline">Use it from Claude or ChatGPT <ArrowRight className="size-4" aria-hidden="true" /></Link>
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
