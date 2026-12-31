"use client";
import { ArrowRight, Check, ImageIcon, Link2, MessageSquareText } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Ember, type EmberMood } from "@/components/ember/ember";
import { Act } from "@/components/film/film";
import { FILM_PLAYS, usePlay } from "@/components/film/play";
import { SignSheet } from "@/components/film/sign-sheet";
import { ramp } from "@/lib/film";
import { JOBS, type JobId } from "@/lib/torch-jobs";
import { createOrb, type OrbLook } from "./torch-orb";

// Torch, the agent, as a scroll film (2026-12-29): a link, a photo and a sentence fall into the orb; it heats up as it
// finds the proof in them; what comes out is the result, signed by the person who saw it; then it goes after an opportunity.
// Everything it does here it does in the app today (lib/copilot.ts). The words are ordinary HTML (film.tsx Act);
// the light behind them is torch-orb.ts, which follows the same scroll.

const GIVEN = [
  { icon: Link2, kind: "A link", what: "github.com/mrivera/arm-planner" },
  { icon: ImageIcon, kind: "A photo", what: "test-bench.jpg" },
  { icon: MessageSquareText, kind: "Or one sentence", what: "“The arm is way faster now”" },
];
const FOUND = ["Robot arm planner, ME 482", "2.3 seconds faster per part", "Timed over 500 test runs", "Prof. Ruiz ran the timing"];
// The app's own jobs (lib/torch-jobs.ts), with what each step did.
const DONE: Record<JobId, { a: string; steps: string[]; yes?: string }> = {
  openings: { a: "Robotics test engineer at Acme Robotics fits best. Your signed work shows two of the three things they need. Your note is ready.", steps: ["Read your signed work", "Checked the openings", "Wrote your note"], yes: "Your yes sends it" },
  research: { a: "Acme is building a cell that welds and inspects in one pass. Your 2.3 second cut is the result to lead with. A machine shop signature is what’s missing.", steps: ["Read your signed work", "Searched the web", "Wrote your brief"] },
  signed: { a: "Your test rig is finished and nobody has signed it. A sponsor engineer used it in October, so I wrote the ask with your photos on it.", steps: ["Read your record", "Wrote the ask"], yes: "Your yes sends it" },
  resume: { a: "Cut robot arm cycle time by 2.3 seconds per part, timed over 500 test runs. Signed by Prof. Dana Ruiz.", steps: ["Read your signed work", "Wrote your lines"] },
};

/** Where the scroll asks each job. */
const ASKED = [0.77, 0.83, 0.89, 0.95];
const STAGES: EmberMood[] = ["idle", "thinking", "happy", "idle"];

function lookAt(p: number, small: boolean): OrbLook {
  const gather = ramp(p, 0.08, 0.27), page = ramp(p, 0.45, 0.54) - ramp(p, 0.68, 0.76);
  const heat = 0.18 + 0.82 * ramp(p, 0.2, 0.34) - 0.62 * ramp(p, 0.47, 0.58);
  const low = small ? 0.68 - 0.4 * ramp(p, 0.17, 0.27) - 0.055 * ramp(p, 0.7, 0.76) : 0.51;
  return { cx: small ? 0.5 : 0.73, cy: low, gather, page: small ? 0 : page, heat, size: small ? 0.86 - 0.2 * ramp(p, 0.7, 0.76) : 1 + 0.08 * page };
}

export function Torch() {
  const track = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), heart = useRef<HTMLDivElement>(null);
  const at = useRef(0), small = useRef(false);
  const [stage, setStage] = useState(0);
  const [ask, setAsk] = useState(0);

  const was = useRef({ stage: 0, ask: 0 });
  const follow = useCallback((p: number) => {
    at.current = p;
    const L = lookAt(p, small.current), h = heart.current;
    if (h) { h.style.setProperty("--cx", `${(L.cx * 100).toFixed(2)}%`); h.style.setProperty("--cy", `${(L.cy * 100).toFixed(2)}%`); h.style.setProperty("--orb", (ramp(p, 0.1, 0.24) * (1 - L.page) * (small.current ? L.size / 0.86 : 1)).toFixed(3)); }
    const s = p < 0.17 ? 0 : p < 0.45 ? 1 : p < 0.73 ? 2 : 3, a = Math.max(0, ASKED.filter((x) => p >= x).length - 1);
    if (s !== was.current.stage) { was.current.stage = s; setStage(s); }
    if (a !== was.current.ask) { was.current.ask = a; setAsk(a); }
  }, []);
  usePlay(track, follow);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const narrow = matchMedia("(max-width: 899px)"), still = !matchMedia(FILM_PLAYS).matches;
    small.current = narrow.matches;
    const turn = () => { small.current = narrow.matches; };
    narrow.addEventListener("change", turn);
    // Held still, it's the orb with your work already in it.
    const hold: OrbLook = { cx: narrow.matches ? 0.5 : 0.73, cy: narrow.matches ? 0.72 : 0.51, gather: 1, page: 0, heat: 0.45, size: 0.9 };
    const stop = createOrb(c, { still, small: narrow.matches, look: () => (still ? hold : lookAt(at.current, small.current)) });
    return () => { narrow.removeEventListener("change", turn); stop?.(); };
  }, []);

  const now = DONE[JOBS[ask].id];
  return (
    <section id="torch" ref={track} aria-label="Torch" className="film tf" style={{ "--screens": 6.4 } as React.CSSProperties}>
      <div className="film-stage">
        <canvas ref={canvas} aria-hidden="true" className="tf-canvas" />
        <div ref={heart} aria-hidden="true" className="tf-heart">
          <span className="tf-orb"><Ember size={176} mood={STAGES[stage]} /></span>
          {GIVEN.map((g, i) => (
            <span key={g.kind} data-fill={`${0.06 + i * 0.035} ${0.17 + i * 0.035}`} className="tf-given" data-n={i}><g.icon className="size-[18px]" /><span><b>{g.kind}</b>{g.what}</span></span>
          ))}
          {FOUND.map((f, i) => <span key={f} data-in={0.27 + i * 0.03} data-out={0.445} data-rise="14" className="tf-found" data-n={i}>{f}</span>)}
        </div>

        <Act from={0} to={0.17}>
          <div className="film-in"><div className="film-col">
            <h2 id="torch-h" className="film-h">Meet Torch, your agent.</h2>
            <p className="film-p">You build. Torch gets it proven, then takes it to the opportunities looking for it.</p>
          </div></div>
        </Act>
        <Act from={0.22} to={0.445}>
          <div className="film-in"><div className="film-col">
            <h3 className="film-h">It finds the proof.</h3>
            <p className="film-p">Drop in a repo, a page or a photo. Torch goes through it and pulls out what you did, the numbers behind it and who was there.</p>
          </div></div>
        </Act>
        <Act from={0.49} to={0.7}>
          <div className="film-in tf-sign">
            <div className="film-col">
              <h3 className="film-h">It gets it signed.</h3>
              <p className="film-p">Torch writes up the result and asks the person who saw it. They sign their own name, so nobody has to take your word for it.</p>
            </div>
            <SignSheet at={[0.56, 0.63]} where="ME 482 Robotics, Fall 2026" work="Made our robot arm 2.3 seconds faster per part" signer="Prof. Dana Ruiz" role="Robotics professor" date="Dec 11, 2026" />
          </div>
        </Act>
        <Act from={0.745} to={1.2}>
          <div className="film-in"><div className="film-col">
            <h3 className="film-h">It goes after the opportunity.</h3>
            <p className="film-p">Give Torch a job. It works through the steps by itself and stops for your yes.</p>
            <div className="ff-ask" role="group" aria-label="Give Torch a job (example)">
              {JOBS.map((j, i) => <button key={j.id} type="button" aria-pressed={i === ask} onClick={() => setAsk(i)}>{j.title}</button>)}
            </div>
            <div aria-live="polite" className="ff-answer"><div key={ask}>
              <ol className="tf-steps">
                {now.steps.map((x, i) => <li key={x} style={{ "--i": i } as React.CSSProperties}><i><Check className="size-3" strokeWidth={3.2} aria-hidden="true" /></i>{x}</li>)}
                {now.yes && <li data-yes style={{ "--i": now.steps.length } as React.CSSProperties}><i />{now.yes}</li>}
              </ol>
              <p className="tf-said">{now.a}</p>
            </div></div>
            <Link href="/ai" className="film-link mt-4 inline-flex min-h-11 items-center gap-1.5 text-[15px]">Use it from Claude or ChatGPT <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div></div>
        </Act>
        <p className="ff-eg">Example work, people and answers</p>
      </div>
    </section>
  );
}
