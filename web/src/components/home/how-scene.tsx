"use client";
import { Link2, Mail, Paperclip, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { Seal, Signature } from "./braid";
import { usePin } from "./use-pin";

// How it works (redesign 2026-12), scroll-locked: one piece of work followed through the three
// steps, the same for any kind of work. It's logged with its proof; the person who saw it approves it by
// typing their name, which becomes their signature; and it goes wherever the member goes. The
// signing card plays by itself, and a visitor can type any name to try it. A real sequence, so the
// steps are numbered. Example work and people.
const STEPS = [
  { title: "Log what you did", body: "A class build, a capstone, research, a club project or something you shipped at work, with the model, code or test data that proves it. Or tell Torch in a sentence and it writes it up." },
  { title: "They approve it with their name", body: "Your professor, sponsor, PI, club officer or manager gets one email. They check it and type their name, and it becomes their signature. No account, no password." },
  { title: "It's yours for good", body: "Each signed piece joins your record, with one link for LinkedIn, a résumé or any application. Change schools or jobs, and it comes with you." },
];
const SIGNER = "Dana Ruiz";

export function HowScene() {
  const { ref, playing, step, go } = usePin(STEPS.length, undefined, 5200);
  return (
    <section id="how" ref={ref as React.RefObject<HTMLElement>} aria-labelledby="how-h" className="pin bw-paper bw-paper-2" style={{ "--p": (step + 1) / STEPS.length } as React.CSSProperties} data-playing={playing || undefined} data-step={step}>
      <div className="pin-stage flex items-center">
        <div className="relative mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-8 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
          <div>
            <h2 id="how-h" className="bw-h2">Three steps. The same for every build.</h2>
            <ol className="bw-steps mt-7 lg:mt-9">
              {STEPS.map((s, k) => (
                <li key={s.title} data-state={k < step ? "done" : k === step ? "now" : "ahead"} className="bw-step">
                  <h3>
                    <button type="button" aria-pressed={k === step} onClick={() => go(k)} className="flex w-full items-center gap-4 text-left">
                      <span aria-hidden="true" className="bw-step-num">{k + 1}</span>
                      <span className="text-[clamp(1.1rem,1.8vw,1.35rem)] font-medium tracking-[-0.02em]">{s.title}</span>
                    </button>
                  </h3>
                  <div className="bw-step-body"><div className="overflow-hidden"><p className="pt-1.5 pl-12 text-[15px] leading-relaxed text-[var(--bw-muted)]">{s.body}</p></div></div>
                </li>
              ))}
            </ol>
          </div>

          <figure className="bw-demo relative mx-auto w-full max-w-[31rem]">
            <div className="bw-demo-card" data-show={step === 0 || undefined} inert={step !== 0} aria-hidden={step !== 0}>
              <p className="flex items-center gap-2 text-[13px] text-[var(--bw-muted)]"><Plus className="size-4" aria-hidden="true" /> New piece of work</p>
              <p className="bw-type mt-4 text-[clamp(1.2rem,2.3vw,1.45rem)] leading-snug font-medium tracking-[-0.02em]"><span>Cut the pick-and-place cycle from 9.4 to 7.1 seconds</span></p>
              <p className="mt-2.5 text-[14px] text-[var(--bw-muted)]">ME 482 Robotics, Fall 2026</p>
              <ul className="mt-5 flex flex-wrap gap-2">
                {["cycle-test-500-runs.csv", "cobot-arm.step"].map((p, i) => <li key={p} className="bw-file bw-attach" style={{ "--i": i } as React.CSSProperties}><Paperclip className="size-3.5" aria-hidden="true" />{p}</li>)}
              </ul>
              <span className="bw-btn bw-btn-sm mt-6 inline-flex">Ask Prof. Dana Ruiz to sign</span>
            </div>

            <SignCard on={step === 1} />

            <div className="bw-demo-card" data-show={step === 2 || undefined} inert={step !== 2} aria-hidden={step !== 2}>
              <p className="text-[13px] text-[var(--bw-muted)]">Maya Chen&apos;s record</p>
              <p className="mt-1 text-[clamp(1.3rem,2.5vw,1.6rem)] font-medium tracking-[-0.025em]">7 pieces of work, each signed</p>
              <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-[var(--bw-wash)] px-3 py-1.5 text-[14px]"><Link2 className="size-4" aria-hidden="true" />brazework.com/v/8f2k4q</p>
              <ul aria-label="Where it goes" className="mt-5 grid grid-cols-2 gap-2">
                {["LinkedIn", "Résumé", "Handshake", "Grad school"].map((p, i) => (
                  <li key={p} className="bw-dest" style={{ "--i": i } as React.CSSProperties}><Seal size={16} className="text-[var(--accent-bw)]" />{p}</li>
                ))}
              </ul>
            </div>
            <figcaption className="absolute right-0 -bottom-7 text-[12px] text-[var(--bw-faint)]">Example work and people</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

// The signing card: the email the signer gets. They type their name to approve, and it becomes
// their signature. While the visitor hasn't touched it, it types the example signer's name and
// signs by itself each time the step comes round; once they type, it's theirs.
function SignCard({ on }: { on: boolean }) {
  const still = useReducedMotion();
  const [name, setName] = useState("");
  const [signed, setSigned] = useState<string | null>(null);
  const mine = useRef(false);
  useEffect(() => {
    if (mine.current) return;
    // Clear it once it has faded out, so it signs again next time round.
    if (!on) { const t = setTimeout(() => { setName(""); setSigned(null); }, 600); return () => clearTimeout(t); }
    if (still) { const t = setTimeout(() => { setName(SIGNER); setSigned(today()); }, 0); return () => clearTimeout(t); }
    let k = 0;
    const t = setInterval(() => {
      k++;
      setName(SIGNER.slice(0, k));
      if (k >= SIGNER.length) { clearInterval(t); setTimeout(() => { if (!mine.current) setSigned(today()); }, 650); }
    }, 85);
    return () => clearInterval(t);
  }, [on, still]);
  const typed = name.trim();
  return (
    <div className="bw-demo-card" data-show={on || undefined} inert={!on} aria-hidden={!on}>
      <p className="flex items-center gap-2 text-[13px] text-[var(--bw-muted)]"><Mail className="size-4" aria-hidden="true" /> To Prof. Dana Ruiz, from Brazework</p>
      <p className="mt-3 text-[16px] leading-snug"><span className="font-medium">Maya Chen asked you to sign this.</span> You were her ME 482 professor. Is it right?</p>
      <p className="mt-3 rounded-xl bg-[var(--bw-wash)] px-4 py-2.5 text-[14.5px] leading-snug">Cut the pick-and-place cycle from 9.4 to 7.1 seconds</p>
      {signed ? (
        <div role="status">
          <Signature name={typed || SIGNER} role="ME 482 professor" date={signed} className="mt-5" />
          <p className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[14px]">
            <span className="bw-stamp flex items-center gap-2 font-medium"><Seal size={18} /> Approved and signed</span>
            <button type="button" onClick={() => { mine.current = true; setSigned(null); setName(""); }} className="bw-link text-[13px] text-[var(--bw-muted)]">Try your own name</button>
          </p>
        </div>
      ) : (
        <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (typed.length >= 2) { mine.current = true; setSigned(today()); } }}>
          <label htmlFor="sign-name" className="text-[13px] text-[var(--bw-muted)]">Type your name to approve and sign</label>
          <div className="bw-sign-live mt-1.5">
            <input id="sign-name" value={name} maxLength={40} autoComplete="off" spellCheck={false} placeholder="Your name"
              onChange={(e) => { mine.current = true; setName(e.target.value); }} className="w-full bg-transparent text-[15px] outline-none placeholder:text-[var(--bw-faint)]" />
            <span aria-hidden="true" className="bw-script bw-sign-preview">{typed}</span>
          </div>
          <button type="submit" disabled={typed.length < 2} className="bw-btn bw-btn-sm mt-4">Approve and sign</button>
        </form>
      )}
    </div>
  );
}

function today() {
  return new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
