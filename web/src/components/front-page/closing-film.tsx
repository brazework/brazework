"use client";
import { useState } from "react";
import { Act, Film, useFilmLight } from "@/components/front-page/film";
import { cleanBuild, signupHref } from "@/lib/front-door";
import type { Shot } from "@/lib/film";

// The homepage's last shot (2026-12-29), the first one's other half. Its three lines are the
// whole story again: the pieces (Do the work), joined at white heat (Get it verified), and the finished machine,
// cool and whole (Send it). It throws sparks as the visitor types what they built. What's typed goes to sign-up (?build=), and the form works without JavaScript.
const SHOTS: Shot[] = [
  { at: 0, draw: 0.7, solid: 1, explode: 0.85, heat: 0.55, sparks: 0.2, turn: -1.1, tilt: 1.16, zoom: 1.2, x: 0.21, y: 0.01 },
  { at: 0.14, explode: 0.7, heat: 0.75, sparks: 0.4 },
  { at: 0.34, explode: 0, heat: 1, draw: 0.5, sparks: 1, turn: -0.5, zoom: 1.08 },
  { at: 0.5, explode: 0, heat: 0.35, draw: 0.15, sparks: 0.3 },
  { at: 0.64, heat: 0.03, draw: 0, sparks: 0 },
  { at: 1, explode: 0, heat: 0.03, draw: 0, sparks: 0, turn: 0.25, tilt: 1.24, zoom: 1.02 },
];
const PHONE: Shot[] = [{ at: 0, x: 0, y: 0.2, zoom: 0.76 }, { at: 1, x: 0, y: 0.2, zoom: 0.76 }];
const LINES = [["Do the work.", "0 0.12"], ["Get it verified.", "0.16 0.32"], ["Send it.", "0.36 0.5"]] as const;
/** This much typed and the machine stands finished. */
const ENOUGH = 20;

export function ClosingFilm() {
  return (
    <>
      <Film id="finale" build="fsae" shots={SHOTS} phone={PHONE} screens={2.1} marks={{ start: 0.9 }}>
        <Closing />
      </Film>
    </>
  );
}

function Closing() {
  const [typed, setTyped] = useState("");
  const { feed } = useFilmLight();
  const line = typed.trim();
  return (
    <Act from={0} to={1.2} role="region" aria-labelledby="start-h">
      <div className="film-in"><div className="ff-open">
        <h2 id="start-h" className="film-h ff-h1 cf-h">{LINES.map(([words, fill]) => <span key={words} data-fill={fill}>{words} </span>)}</h2>
        <div data-in={0.52} data-out={1.2} data-rise={24}>
          <p className="film-p">Start with one thing you’re proud of. Someone who saw it signs it, and next time you apply, you send proof.</p>
          <form action="/signup" onSubmit={(e) => { e.preventDefault(); location.assign(signupHref("", cleanBuild(typed))); }} className="ff-form">
            <label htmlFor="start-build" className="sr-only">What did you build?</label>
            <div className="bw-ask">
              <input id="start-build" name="build" value={typed} maxLength={300} autoComplete="off" enterKeyHint="go" placeholder="What did you build?"
                onChange={(e) => { setTyped(e.target.value); feed(Math.min(1, e.target.value.trim().length / ENOUGH)); }}
                className="min-w-0 flex-1 bg-transparent px-5 text-[16px] outline-none placeholder:text-[var(--bw-faint)]" />
              <button type="submit" className="bw-btn shrink-0">Get it verified</button>
            </div>
            <p className="ff-note" aria-live="polite">{line.length >= ENOUGH ? "That’s your first piece. Next, someone who saw it signs." : "Free to start. No account needed to sign."}</p>
          </form>
        </div>
      </div></div>
    </Act>
  );
}
