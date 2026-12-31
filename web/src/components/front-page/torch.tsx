"use client";
import { ArrowRight, Check, FileText, Link2, MessageSquareText } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Ember, type EmberMood } from "@/components/ember/ember";
import { Act } from "@/components/front-page/film";
import { FILM_PLAYS, usePlay } from "@/components/front-page/play";
import { SignSheet } from "@/components/front-page/sign-sheet";
import { ramp } from "@/lib/film";
import { createOrb, type OrbLook } from "./torch-orb";

// Torch, the agent, as a scroll film (2026-12-29): a repo, its README and a sentence fall into the orb; it heats up as it
// finds the proof in them; what comes out is the result, signed by the person who saw it; then what else it can do.
// Everything it does here it does in the app today. The words are ordinary HTML (film.tsx Act);
// the light behind them is torch-orb.ts, which follows the same scroll.

const GIVEN = [
  { icon: Link2, kind: "A public repo", what: "github.com/mrivera/arm-planner" },
  { icon: FileText, kind: "Its README", what: "Cycle test, 500 runs" },
  { icon: MessageSquareText, kind: "Or one sentence", what: "“The arm is way faster now”" },
];
const FOUND = ["Robot arm planner, ME 482", "2.3 seconds faster per part", "Timed over 500 test runs", "Last commit, Dec 9"];
// Things Torch does in the app today (lib/copilot-tools.ts), with what each step did.
const JOBS = [
  { title: "Ask someone to sign", steps: ["Found what isn’t signed", "Wrote the email"], yes: "Your yes sends it", a: "Your test rig is finished and nobody has signed it. I wrote the ask for the sponsor engineer who used it in October." },
  { title: "Write up a project", steps: ["Read the repo", "Wrote the page"], yes: "Your yes adds it", a: "Robot arm planner. Made the arm 2.3 seconds faster per part, timed over 500 test runs." },
  { title: "Find a club", steps: ["Searched clubs", "Checked events"], yes: "Your yes joins it", a: "The Robotics Society builds arms like yours and has an open build night on Thursday." },
];

/** Where the scroll asks each job. */
const ASKED = [0.77, 0.85, 0.93];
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

  const now = JOBS[ask];
  return (
    <section id="torch" ref={track} aria-label="Torch" className="film tf" style={{ "--screens": 4.4 } as React.CSSProperties}>
      <div className="film-stage">
        <canvas ref={canvas} aria-hidden="true" className="tf-canvas" />
        <div ref={heart} aria-hidden="true" className="tf-heart">
          <span className="tf-orb"><Ember size={176} mood={STAGES[stage]} /></span>
          {GIVEN.map((g, i) => (
            <span key={g.kind} data-fill={`${0.06 + i * 0.035} ${0.17 + i * 0.035}`} className="tf-given" data-n={i}><g.icon className="size-[18px]" /><span><b>{g.kind}</b>{g.what}</span></span>
          ))}
          {FOUND.map((f, i) => <span key={f} data-in={0.27 + i * 0.03} data-out={0.445} data-rise="14" className="tf-found" data-n={i}>{f}</span>)}
        </div>

        <Act from={0} to={0.19}>
          <div className="film-in"><div className="film-col">
            <h2 id="torch-h" className="film-h">Meet Torch, your career engine.</h2>
            <p className="film-p">You build. Torch does the writing and the asking, and stops for your yes.</p>
          </div></div>
        </Act>
        <Act from={0.19} to={0.465}>
          <div className="film-in"><div className="film-col">
            <h3 className="film-h">It finds the proof.</h3>
            <p className="film-p">Give it a public GitHub link or one sentence. Torch pulls out what you did and the numbers behind it.</p>
          </div></div>
        </Act>
        <Act from={0.465} to={0.735}>
          <div className="film-in tf-sign">
            <div className="film-col">
              <h3 className="film-h">It gets it signed.</h3>
              <p className="film-p">Torch writes up the result and the email to the person who saw it. You send it, and they sign their own name.</p>
            </div>
            <SignSheet at={[0.56, 0.63]} where="ME 482 Robotics, Fall 2026" work="Made our robot arm 2.3 seconds faster per part" signer="Prof. Dana Ruiz" role="Robotics professor" date="Dec 11, 2026" />
          </div>
        </Act>
        <Act from={0.735} to={1.2}>
          <div className="film-in"><div className="film-col">
            <h3 className="film-h">It keeps things moving.</h3>
            <p className="film-p">Ask for what you need next. Torch looks it up, prepares it, and nothing happens until you say yes.</p>
            <div className="ff-ask" role="group" aria-label="Ask Torch (example)">
              {JOBS.map((j, i) => <button key={j.title} type="button" aria-pressed={i === ask} onClick={() => setAsk(i)}>{j.title}</button>)}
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
