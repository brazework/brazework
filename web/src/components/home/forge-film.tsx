"use client";
import { BOTH } from "@/lib/product";
import { ArrowDown, ArrowRight, Box, Paperclip } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Act, Film, Typed } from "@/components/film/film";
import { SignSheet } from "@/components/film/sign-sheet";
import { cleanBuild, signupHref } from "@/lib/front-door";
import type { Shot } from "@/lib/film";
import { Seal } from "./braid";

// The homepage's opening, as one shot. It starts on the pain people arrive with, then shows where the proof comes from: Build
// it, the pieces come together and cool into a finished machine; Prove it, the person who saw it signs; Own it, the link that
// carries it. The scroll plays it (components/film). Every name and number is an example, and the page says so. It says only
// what someone gets after signing up today (2026-12-31). What's typed goes to sign-up (?build=, lib/front-door.ts), and the
// form works without JavaScript.

const SHOTS: Shot[] = [
  { at: 0, draw: 0.6, solid: 1, explode: 0.8, heat: 0.62, sparks: 0.25, turn: -0.5, tilt: 1.12, zoom: 1.24, x: 0.2, y: 0.02, labels: 0 },
  { at: 0.12, explode: 0.6, heat: 0.85, turn: -0.2, zoom: 1.12, sparks: 0.6 },
  { at: 0.24, explode: 0, heat: 1, draw: 0.6, sparks: 1, turn: 0.35, zoom: 1.02 },
  { at: 0.33, heat: 0.05, sparks: 0, draw: 0, turn: 0.75, tilt: 1.2, zoom: 1, labels: 1 },
  { at: 0.41, labels: 0, x: 0.2 },
  { at: 0.47, x: 0.24, y: -0.05, zoom: 1.12, turn: 1.35, heat: 0.03 },
  { at: 0.7, x: 0.24, y: -0.05, zoom: 1.12, turn: 1.8 },
  { at: 1, x: 0.2, y: -0.03, zoom: 1.06, turn: 2.5, tilt: 1.24, heat: 0.03 },
];
const PHONE: Shot[] = [
  { at: 0, x: 0, y: 0.47, zoom: 0.92 },
  { at: 0.1, x: 0, y: 0.38, zoom: 0.88 },
  { at: 0.18, x: 0, y: -0.17, zoom: 0.78 },
  { at: 0.4, x: 0, y: -0.17, zoom: 0.78 },
  { at: 0.47, x: 0, y: -0.25, zoom: 1.02 },
  { at: 0.74, x: 0, y: -0.25, zoom: 1.02 },
  { at: 0.8, x: 0, y: -0.2, zoom: 0.8 },
  { at: 1, x: 0, y: -0.2, zoom: 0.8 },
];
const CALLOUTS = { j2: "38 N·m at the shoulder", elbow: "Harmonic drive, 100:1", grip: "Holds 3 kg to 0.05 mm" };
export function ForgeFilm() {
  return (
    <Film id="top" build="arm" shots={SHOTS} phone={PHONE} screens={5.4} callouts={CALLOUTS} marks={{ build: 0.24, how: 0.5, work: 0.86 }}>
      <Opening />
      <Act from={0.115} to={0.43}>
        <div className="film-in"><div className="film-col">
          <h2 className="film-h">Build it.</h2>
          <p className="film-p">A robot arm, an app, a bridge, an experiment. Save what you did, with the files that show it.</p>
          <div className="ff-line">
            <Typed words="Made our robot arm 2.3 seconds faster per part" from={0.16} to={0.25} className="ff-typed" />
            <ul aria-label="Proof" className="ff-files">
              <li data-in={0.25} data-out={1} data-rise={10}><Paperclip aria-hidden="true" />cycle-test-500-runs.csv</li>
              <li data-in={0.27} data-out={1} data-rise={10}><Box aria-hidden="true" />cobot-arm.step</li>
            </ul>
          </div>
        </div></div>
      </Act>
      <Act from={0.43} to={0.75}>
        <div className="film-in ff-prove">
          <div className="film-col">
            <h2 className="film-h">Prove it.</h2>
            <p className="film-p">Someone who saw it signs it, by name, straight from their email. Now nobody has to take your word for it.</p>
          </div>
          <SignSheet at={[0.5, 0.59]} where="ME 482 Robotics, Fall 2026" work="Made our robot arm 2.3 seconds faster per part" signer="Prof. Dana Ruiz" role="Robotics professor" date="Dec 11, 2026" />
        </div>
      </Act>
      <Act from={0.75} to={1.2}>
        <div className="film-in"><div className="film-col">
          <h2 className="film-h">Own it.</h2>
          <p className="film-p">It stays on your record after you graduate or change jobs. Every piece has its own link, and anyone can open it and see who signed.</p>
          <p className="ff-link" data-in={0.8} data-out={1.2} data-rise={12}><Seal size={20} />brazework.com/v/8f2k4q</p>
        </div></div>
      </Act>
      <p className="ff-eg">Example work, people and answers</p>
    </Film>
  );
}

function Opening() {
  const [typed, setTyped] = useState("");
  return (
    <Act from={0} to={0.12} aria-labelledby="top-h" role="region">
      <div className="film-in"><div className="ff-open">
        {/* lib/product.ts PAIN, broken where it reads best */}
        <h1 id="top-h" className="film-h ff-h1">Interviews <br />should be <br />about the work.</h1>
        <p className="film-p"><strong className="ff-fix">{BOTH}</strong></p>
        <div className="ff-doors"><a href="#hero-build" className="bw-btn">Get asked about what you built</a><Link href="/companies" className="bw-btn">Know what to ask <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
        {/* The builder's door: the old opening line, now where builders start. */}
        <form action="/signup" onSubmit={(e) => { e.preventDefault(); location.assign(signupHref("", cleanBuild(typed))); }} className="ff-form">
          <label htmlFor="hero-build" className="sr-only">What did you build?</label>
          <div className="bw-ask">
            <input id="hero-build" name="build" value={typed} maxLength={300} autoComplete="off" enterKeyHint="go" onChange={(e) => setTyped(e.target.value)} placeholder="What did you build?" className="min-w-0 flex-1 bg-transparent px-5 text-[16px] outline-none placeholder:text-[var(--bw-faint)]" />
            <button type="submit" className="bw-btn shrink-0">Start your record</button>
          </div>
          <p className="ff-note">Free to start. No account needed to sign.</p>
        </form>
        {/* The builder's loop in four words (Josh, 2026-12-31): the whole product, understood in one glance. */}
        <ol className="ff-loop" aria-label="How it works"><li><b>Build</b><span>Log it as you go, with Torch.</span></li><li><b>Sign</b><span>Whoever saw it puts their name on it.</span></li><li><b>Show</b><span>LinkedIn, résumé, cards, your page.</span></li><li><b>Get asked</b><span>About the work, not the résumé.</span></li></ol>
      </div></div>
      <a href="#build" className="ff-cue"><span>Watch one get made</span><ArrowDown className="size-4" aria-hidden="true" /></a>
    </Act>
  );
}
