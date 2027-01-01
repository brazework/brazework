"use client";
import { useState } from "react";
import { Fire } from "@/components/front/fire";
import { cleanBuild, signupHref } from "@/lib/front-door";

// The homepage's last word (2026-12-31 night): the three lines, and the box to start. It ends where it
// began, at the fire, and the fire takes what you type. What's typed goes to sign-up (?build=), and the form works without JavaScript.
const LINES = ["Build it.", "Get it verified.", "Go further."] as const;
const ENOUGH = 20;

export function Finale() {
  const [typed, setTyped] = useState("");
  const line = typed.trim();
  return (
    <section id="finale" aria-labelledby="start-h" className="nt nt-end fn">
      <Fire stir={typed.length} />
      <div className="fn-in">
        <h2 id="start-h" className="film-h ff-h1 fn-h">{LINES.map((w, i) => <span key={w} style={{ "--i": i } as React.CSSProperties}>{w} </span>)}</h2>
        <p className="film-p">Start with one thing you’re building. Torch finds where it can take you.</p>
        <form action="/signup" onSubmit={(e) => { e.preventDefault(); location.assign(signupHref("", cleanBuild(typed))); }} className="ff-form">
          <label htmlFor="start-build" className="sr-only">What did you build?</label>
          <div className="bw-ask">
            <input id="start-build" name="build" value={typed} maxLength={300} autoComplete="off" enterKeyHint="go" placeholder="What did you build?" onChange={(e) => setTyped(e.target.value)}
              className="min-w-0 flex-1 bg-transparent px-5 text-[16px] outline-none placeholder:text-[var(--bw-faint)]" />
            <button type="submit" className="bw-btn shrink-0">Start your record</button>
          </div>
          <p className="ff-note" aria-live="polite">{line.length >= ENOUGH ? "That’s your first piece. Next, what backs it up." : "Free to start."}</p>
        </form>
      </div>
    </section>
  );
}
