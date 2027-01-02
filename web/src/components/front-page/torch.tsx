"use client";
import { ArrowRight, Check, FileText, Link2, MessageSquareText } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Fire } from "@/components/front/fire";
import { Act } from "@/components/front-page/film";
import { FILM_PLAYS, usePlay } from "@/components/front-page/play";
import { SignSheet } from "@/components/front-page/sign-sheet";
import { calm } from "@/components/light/calm";
import { ramp } from "@/lib/film";
import { createSparks, pageShape, pathsShape, peopleShape, wordsShape, type Shape, type Sparks } from "./sparks";

// Torch, the agent, as a flame you can play with (2027-01-01). It leans away from the pointer; the work you give it burns
// brighter and comes back as words, in sparks, and so does anything the visitor types; the same sparks write the signature,
// which a person gives and Torch can't; then each thing you ask for is a shape they take. The scroll says which moment it is
// (play.ts) and the sparks move by themselves (sparks.ts). Everything it does here it does in the app today. The words are
// ordinary HTML (film.tsx Act), so nothing is lost where the light can't play.

const GIVEN = [
  { icon: Link2, kind: "A public repo", what: "github.com/mrivera/deploy-cache" },
  { icon: FileText, kind: "Its history", what: "212 deploys, timed" },
  { icon: MessageSquareText, kind: "Or one sentence", what: "“Deploys are way faster now”" },
];
const RESULT = "Cut our deploys from 40 minutes to 6", SIGNER = "Dana Ruiz";
const ENDS = [{ x: -0.62, y: 1.02 }, { x: 0.4, y: 0.82 }, { x: -0.72, y: 0.55 }];
// Examples, like the rest of this scene: no real company is named (2027-01-01).
const FITS = [{ title: "Platform engineer", by: "A hospital network" }, { title: "Maintainer", by: "An open source project" }, { title: "Reliability prize", by: "A funded competition" }];
// Things Torch does in the app today (lib/copilot-tools.ts), with what each step did.
const JOBS = [
  { title: "Find where it fits", steps: ["Read your verified work", "Checked what each one asks for"], yes: "You choose where it goes", a: "Your deploy work shows software that holds up in production. These want that." },
  { title: "Get it verified", steps: ["Found what isn’t backed up", "Wrote the email"], yes: "Your yes sends it", a: "Your rollback is live and nobody has confirmed it. I wrote to the engineer who was on call when it ran." },
  { title: "Write up a project", steps: ["Read the repo", "Wrote the page"], yes: "Your yes adds it", a: "Deploy cache. Cut deploys from 40 minutes to 6, timed over 212 of them." },
  { title: "Find a club", steps: ["Searched clubs", "Checked events"], yes: "Your yes joins it", a: "The Robotics Society writes the software for its own robots and has an open build night on Thursday." },
];

/** Where the scroll asks each job. */
const ASKED = [0.74, 0.81, 0.88, 0.94];

/** Where the flame stands, in shares of the stage, and how tall it is. On a phone it makes room for the words below it. */
function standAt(p: number, small: boolean, w: number, h: number) {
  if (!small) return { x: w * 0.72, y: h * 0.84, tall: Math.min(h * 0.66, w * 0.44) };
  const up = ramp(p, 0.15, 0.25), top = ramp(p, 0.7, 0.76);
  return { x: w * 0.5, y: h * (0.9 - 0.42 * up - 0.12 * top), tall: h * (0.48 - 0.17 * up - 0.07 * top) };
}

/** Where in the scroll each stage has come to rest. */
const SETTLES = [0, 0.25, 0.4, 0.6, 0.9];

/** Whether the scene holds still and plays as you scroll (play.ts). It can change while the page is open: a tablet turned on its side. */
const plays = { now: () => matchMedia(FILM_PLAYS).matches, watch: (tell: () => void) => { const q = matchMedia(FILM_PLAYS); q.addEventListener("change", tell); return () => q.removeEventListener("change", tell); } };

export function Torch() {
  const playing = useSyncExternalStore(plays.watch, plays.now, () => false);
  const track = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), heart = useRef<HTMLDivElement>(null);
  const at = useRef(0), rest = useRef(0), sparks = useRef<Sparks | null>(null);
  const [stage, setStage] = useState(0);
  const [ask, setAsk] = useState(0);
  const [typed, setTyped] = useState("");
  const [turn, setTurn] = useState(0);

  const was = useRef({ stage: 0, ask: 0 });
  const follow = useCallback((p: number) => {
    at.current = p;
    const s = p < 0.17 ? 0 : p < 0.32 ? 1 : p < 0.465 ? 2 : p < 0.735 ? 3 : 4, a = Math.max(0, ASKED.filter((x) => p >= x).length - 1);
    if (s !== was.current.stage) { was.current.stage = s; setStage(s); }
    if (a !== was.current.ask) { was.current.ask = a; setAsk(a); }
  }, []);
  usePlay(track, follow);

  useEffect(() => {
    const c = canvas.current, h = heart.current;
    if (!c || !h) return;
    const narrow = matchMedia("(max-width: 899px)"), still = !playing, held = !still && calm();
    // Held still on a slow computer, the scene still changes as you scroll: the flame is drawn once a stage, where that stage settles.
    const made = createSparks(c, { count: narrow.matches ? 6000 : 15000, still: calm(), place: (w, hi) => {
      const f = still ? { x: w * (narrow.matches ? 0.5 : 0.72), y: hi * 0.9, tall: hi * (narrow.matches ? 0.46 : 0.66) } : standAt(held ? rest.current : at.current, narrow.matches, w, hi);
      h.style.setProperty("--fx", `${f.x.toFixed(1)}px`); h.style.setProperty("--fy", `${f.y.toFixed(1)}px`); h.style.setProperty("--tall", `${f.tall.toFixed(1)}px`);
      return f;
    } });
    sparks.current = made;
    // A new size asks for the shape again, set to fit.
    let w = c.clientWidth, t = 0;
    const ro = new ResizeObserver(() => { if (Math.abs(c.clientWidth - w) > 8) { w = c.clientWidth; window.clearTimeout(t); t = window.setTimeout(() => setTurn((n) => n + 1), 200); } });
    ro.observe(c);
    return () => { window.clearTimeout(t); ro.disconnect(); made?.stop(); sparks.current = null; };
  }, [playing]);

  const own = typed.replace(/\s+/g, " ").trim();
  useEffect(() => {
    const c = canvas.current, s = sparks.current;
    if (!c || !s || !playing) return;
    const wait = window.setTimeout(() => {
      rest.current = SETTLES[stage];
      const small = matchMedia("(max-width: 899px)").matches, w = c.clientWidth, h = c.clientHeight, N = small ? 6000 : 15000;
      // Measured where it will stand, not where it's passing.
      const f = standAt(SETTLES[stage], small, w, h), wide = small ? w * 0.84 : Math.min(w * 0.42, 620), T = f.tall;
      const face = getComputedStyle(c.parentElement!).fontFamily, pen = getComputedStyle(c).fontFamily;
      const words = (text: string, lines: number): Shape => wordsShape(N, text, (px) => `600 ${px}px ${face}`, { x: 0, y: T * (small ? 0.62 : 0.56), wide, px: small ? 34 : 58, lines, share: 0.86 });
      if (stage === 0) s.to(null);
      else if (stage === 1) { s.to(null); s.feed(1); }
      else if (stage === 2) { s.to(words(own || RESULT, 4)); s.feed(0.5); }
      else if (stage === 3) s.to(wordsShape(N, SIGNER, (px) => `600 ${px}px ${pen}`, { x: 0, y: T * (small ? 0.66 : 0.86), wide, px: small ? 84 : 150, lines: 1, share: 0.8, pen: true }));
      else if (ask === 0) s.to(pathsShape(N, ENDS.map((e) => ({ x: small ? Math.sign(e.x) * w * 0.24 : e.x * 290, y: e.y * T })), { from: { x: 0, y: T * 0.12 } }));
      else if (ask === 1) s.to(wordsShape(N, "Did you see it work?", (px) => `600 ${px}px ${face}`, { x: 0, y: T * 0.6, wide, px: small ? 40 : 76, lines: 2, share: 0.84 }));
      else if (ask === 2) s.to(pageShape(N, { x: 0, y: T * 0.55, w: Math.min(wide * 0.6, T * 0.78), h: T * 0.9 }));
      else s.to(peopleShape(N, { x: 0, y: T * 0.54, r: T * 0.36 }));
    }, own && stage === 2 ? 320 : 0);
    return () => window.clearTimeout(wait);
  }, [stage, ask, own, turn, playing]);
  // Where the scene reads down the page, the big flame is already out of sight above, so a small one under the box writes it.
  const [spelled, setSpelled] = useState("");
  useEffect(() => { const t = window.setTimeout(() => setSpelled(own), 320); return () => window.clearTimeout(t); }, [own]);

  const now = JOBS[ask];
  return (
    <section id="torch" ref={track} aria-label="Torch" className="film tf" style={{ "--screens": 3.7 } as React.CSSProperties}>
      <div className="film-stage">
        <canvas ref={canvas} aria-hidden="true" className="tf-canvas" />
        <div ref={heart} className="tf-heart">
          {GIVEN.map((g, i) => (
            <span key={g.kind} aria-hidden="true" data-fill={`${0.14 + i * 0.03} ${0.25 + i * 0.03}`} className="tf-given" data-n={i}><g.icon className="size-[18px]" /><span><b>{g.kind}</b>{g.what}</span></span>
          ))}
          {playing && stage === 4 && ask === 0 && FITS.map((w, i) => <p key={w.title} className="tf-fit" style={{ "--x": ENDS[i].x, "--y": ENDS[i].y, "--i": i } as React.CSSProperties}><b>{w.title}</b>{w.by}</p>)}
        </div>

        <Act from={0} to={0.165}>
          <div className="film-in"><div className="film-col">
            <h2 id="torch-h" className="film-h">Meet Torch.</h2>
            <p className="film-p">Your AI agent. You build; Torch does the writing, the checking and the looking, and stops for your yes.</p>
          </div></div>
        </Act>
        <Act from={0.165} to={0.465}>
          <div className="film-in"><div className="film-col">
            <h3 className="film-h">It finds what you really did.</h3>
            <p className="film-p">Give it a public GitHub link or one sentence. Torch pulls out the result and the numbers behind it.</p>
            <div className="bw-ask tf-try"><input value={typed} maxLength={80} autoComplete="off" aria-label="Type something you built, and Torch spells it out" placeholder="Try it: type something you built" onChange={(e) => { setTyped(e.target.value); sparks.current?.feed(0.2); }} /></div>
            {!playing && own && <Fire say={spelled} className="tf-own" />}
          </div></div>
        </Act>
        <Act from={0.465} to={0.735}>
          <div className="film-in tf-sign">
            <div className="film-col">
              <h3 className="film-h">Then a person confirms it.</h3>
              <p className="film-p">Torch writes to someone who was there, and you send it. They check it and sign their own name. Torch never can.</p>
            </div>
            <SignSheet at={[0.5, 0.6]} where="Platform team, December 2026" work={RESULT} signer="Dana Ruiz" role="Staff engineer" date="Dec 11, 2026" />
          </div>
        </Act>
        <Act from={0.735} to={1.2}>
          <div className="film-in"><div className="film-col">
            <h3 className="film-h">Then it finds where it can take you.</h3>
            <p className="film-p">Ask for what you need next. Nothing happens until you say yes.</p>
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
