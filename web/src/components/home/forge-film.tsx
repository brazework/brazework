"use client";
import { FIX, LINE } from "@/lib/product";
import { ArrowDown, ArrowRight, Box, Paperclip } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Act, Film, Typed, useFilmLight } from "@/components/film/film";
import { SignSheet } from "@/components/film/sign-sheet";
import { cleanBuild, signupHref } from "@/lib/front-door";
import type { Shot } from "@/lib/film";
import { Seal } from "./braid";

// The homepage's opening, as one shot (2026-12-29). It starts on the pain people arrive with (2026-12-30), then shows
// where the proof comes from: one piece of work, from pieces in the fire to a record
// that answers for you. The scroll plays it (components/film): Build it, the pieces come together and cool
// into a finished machine; Prove it, the person who saw it signs; Own it, the machine turns to light and the
// light is the record's brain, which the visitor can question. Every name, number and answer is an example,
// and the page says so. What's typed in the first box goes to sign-up (?build=, lib/front-door.ts), and the
// form works without JavaScript.

const SHOTS: Shot[] = [
  { at: 0, draw: 0.6, solid: 1, explode: 0.8, heat: 0.62, sparks: 0.25, turn: -0.5, tilt: 1.12, zoom: 1.24, x: 0.2, y: 0.02, dust: 0, labels: 0 },
  { at: 0.096, explode: 0.68, heat: 0.8, turn: -0.2, zoom: 1.12, sparks: 0.5 },
  { at: 0.184, explode: 0, heat: 1, draw: 0.6, sparks: 1, turn: 0.35, zoom: 1.02 },
  { at: 0.232, explode: 0, heat: 0.34, sparks: 0.25, draw: 0.25 },
  { at: 0.273, heat: 0.05, sparks: 0, draw: 0, turn: 0.75, tilt: 1.2, zoom: 1.0, labels: 0 },
  { at: 0.287, labels: 1 },
  { at: 0.314, labels: 1, x: 0.2, turn: 1.0 },
  { at: 0.335, labels: 0 },
  { at: 0.369, x: 0.24, y: -0.05, zoom: 1.12, turn: 1.35, heat: 0.03 },
  { at: 0.464, x: 0.24, y: -0.05, zoom: 1.12, turn: 1.7, dust: 0 },
  { at: 0.54, dust: 1, x: 0.21, y: 0, zoom: 1.04, turn: 2.6, tilt: 1.36 },
  // Each question turns the brain to the work that answers it, and comes closer.
  { at: 0.6, dust: 1, turn: 2.75, zoom: 1.0 },
  { at: 0.66, dust: 1, turn: 2.95, zoom: 0.84, y: 0.02 },
  { at: 0.76, dust: 1, turn: 2.3, zoom: 0.84, y: 0.05 },
  { at: 0.86, dust: 1, turn: 3.1, zoom: 1.12, y: 0 },
  { at: 1, dust: 1, turn: 3.6, zoom: 1.0, y: 0 },
];
const PHONE: Shot[] = [
  { at: 0, x: 0, y: 0.47, zoom: 0.92 },
  { at: 0.096, x: 0, y: 0.38, zoom: 0.88 },
  { at: 0.184, x: 0, y: -0.17, zoom: 0.78 },
  { at: 0.314, x: 0, y: -0.17, zoom: 0.78 },
  { at: 0.369, x: 0, y: -0.25, zoom: 1.02 },
  { at: 0.464, x: 0, y: -0.25, zoom: 1.02 },
  { at: 0.546, x: 0, y: -0.23, zoom: 1.06 },
  { at: 0.66, x: 0, y: -0.23, zoom: 0.98 },
  { at: 0.76, x: 0, y: -0.23, zoom: 0.98 },
  { at: 1, x: 0, y: -0.23, zoom: 1.06 },
];
const CALLOUTS = { j2: "38 N·m at the shoulder", elbow: "Harmonic drive, 100:1", grip: "Holds 3 kg to 0.05 mm" };

// What someone might ask, and what the record says back. The last one is the point: with nothing signed, it says so.
const ASKS = [
  { q: "Can she make a machine faster?", a: "Yes. She took 2.3 seconds off every part a robot arm moves, over 500 test runs.", by: "Signed by Prof. Dana Ruiz, robotics professor" },
  { q: "Has she worked with a team?", a: "Yes. Three people built a race car frame. Her part was the analysis and the test rig.", by: "Signed by J. Park, sponsor engineer" },
  { q: "Has she run a budget?", a: "Nothing signed shows that yet.", by: "It never guesses. She sees the question, and what to get signed next." },
];

/** Where in the film each question gets asked. */
const ASKED = [0.6, 0.71, 0.82];

export function ForgeFilm() {
  return (
    <Film id="top" build="arm" brain shots={SHOTS} phone={PHONE} screens={9.2} callouts={CALLOUTS} marks={{ build: 0.22, how: 0.44, work: 0.63 }}>
      <Opening />
      <Act from={0.116} to={0.321}>
        <div className="film-in"><div className="film-col">
          <h2 className="film-h">Build it.</h2>
          <p className="film-p">A robot arm, an app, a bridge, an experiment. Drop in a link, a photo or one sentence. Torch, your agent, takes it from there.</p>
          <div className="ff-line">
            <Typed words="Made our robot arm 2.3 seconds faster per part" from={0.143} to={0.212} className="ff-typed" />
            <ul aria-label="Proof" className="ff-files">
              <li data-in={0.219} data-out={1} data-rise={10}><Paperclip aria-hidden="true" />cycle-test-500-runs.csv</li>
              <li data-in={0.236} data-out={1} data-rise={10}><Box aria-hidden="true" />cobot-arm.step</li>
            </ul>
          </div>
        </div></div>
      </Act>
      <Act from={0.335} to={0.485}>
        <div className="film-in ff-prove">
          <div className="film-col">
            <h2 className="film-h">Prove it.</h2>
            <p className="film-p">Someone who saw it signs it, by name, straight from their email. Now nobody has to take your word for it.</p>
          </div>
          <SignSheet at={[0.382, 0.437]} where="ME 482 Robotics, Fall 2026" work="Made our robot arm 2.3 seconds faster per part" signer="Prof. Dana Ruiz" role="Robotics professor" date="Dec 11, 2026" />
        </div>
      </Act>
      <Own />
      <p className="ff-eg">Example work, people and answers</p>
    </Film>
  );
}

function Opening() {
  const [typed, setTyped] = useState("");
  return (
    <Act from={0} to={0.113} aria-labelledby="top-h" role="region">
      <div className="film-in"><div className="ff-open">
        {/* lib/product.ts PAIN, broken where it reads best */}
        <h1 id="top-h" className="film-h ff-h1">Applying <br />and hearing <br />nothing?</h1>
        <p className="film-p"><strong className="ff-fix">{FIX}</strong> {LINE}</p>
        <form action="/signup" onSubmit={(e) => { e.preventDefault(); location.assign(signupHref("", cleanBuild(typed))); }} className="ff-form">
          <label htmlFor="hero-build" className="sr-only">What did you build?</label>
          <div className="bw-ask">
            <input id="hero-build" name="build" value={typed} maxLength={300} autoComplete="off" enterKeyHint="go" onChange={(e) => setTyped(e.target.value)} placeholder="What did you build?" className="min-w-0 flex-1 bg-transparent px-5 text-[16px] outline-none placeholder:text-[var(--bw-faint)]" />
            <button type="submit" className="bw-btn shrink-0">Start your record</button>
          </div>
          <p className="ff-note">Free to start. No account needed to sign.</p>
        </form>
        <Link href="/companies" className="ff-hiring">Hiring? Know what to ask every candidate <ArrowRight className="size-4" aria-hidden="true" /></Link>
      </div></div>
      <a href="#build" className="ff-cue"><span>Watch one get made</span><ArrowDown className="size-4" aria-hidden="true" /></a>
    </Act>
  );
}

function Own() {
  const { light, follow } = useFilmLight();
  const [at, setAt] = useState(-1);
  const pick = useCallback((i: number) => { setAt(i); light(i === 2 ? -1 : i); }, [light]);
  // The scroll asks them one after another; a tap asks any of them, until the scroll reaches the next.
  useEffect(() => {
    let was = -1;
    return follow((p) => {
      const n = ASKED.filter((x) => p >= x).length - 1;
      if (n !== was) { was = n; pick(n); }
    });
  }, [follow, pick]);
  const now = ASKS[at];
  return (
    <Act from={0.509} to={1.2}>
      <div className="film-in"><div className="film-col">
        <h2 className="film-h">Own it.</h2>
        <p className="film-p">Now it answers for you. Anyone can ask your record a question, and every answer points at the signed work behind it.</p>
        <div className="ff-ask" role="group" aria-label="Ask this example record">
          {ASKS.map((x, i) => <button key={x.q} type="button" aria-pressed={i === at} onClick={() => pick(i)}>{x.q}</button>)}
        </div>
        <div aria-live="polite" className="ff-answer" data-none={at === 2 || undefined}>
          {now ? <div key={at}><p>{now.a}</p><p className="ff-by">{at !== 2 && <Seal size={18} />}{now.by}</p></div> : <p className="ff-try">Ask it one.</p>}
        </div>
      </div></div>
    </Act>
  );
}
