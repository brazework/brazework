"use client";
import { ArrowUpRight, Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ROOMS } from "./room";

// The visitor runs the interview (/companies, 2026-12-28). Two candidates, one résumé line: open each
// question to hear both answers, then say who did the work. When you decide, a warm light falls on the side
// that did it. The visitor judges
// the answers here, never Torch, which is how the product works too. The first question starts open, so the
// section makes sense before anyone presses anything, and without JavaScript.
const NAMES = ["Candidate A", "Candidate B"] as const;

export function InterviewRoom() {
  const [at, setAt] = useState(0);
  const [asked, setAsked] = useState<number[]>([0]);
  const [pick, setPick] = useState<0 | 1 | null>(null);
  const room = ROOMS[at];
  // The button you press goes away, so focus moves to what it opened: the answers, or who did the work.
  const box = useRef<HTMLDivElement>(null);
  const next = useRef<string | null>(null);
  useEffect(() => { if (next.current) box.current?.querySelector<HTMLElement>(next.current)?.focus({ preventScroll: true }); next.current = null; }, [at, asked, pick]);
  const open = (i: number) => pick !== null || asked.includes(i);
  const enter = (i: number) => { if (pick !== null) next.current = "[data-row='0']"; setAt(i); setAsked([0]); setPick(null); };
  const early = asked.length === 1;

  return (
    <div ref={box} className="rm" data-did={pick === null ? undefined : room.did}>
      <div role="group" aria-label="Pick a kind of work" className="bw-chips justify-center">
        {ROOMS.map((r, i) => <button key={r.id} type="button" className="bw-chip" aria-pressed={i === at} onClick={() => enter(i)}>{r.field}</button>)}
      </div>

      <div className="rm-sheet">
        <p className="rm-both"><b>Both résumés say</b>{room.claim}</p>
        <div className="rm-heads">
          {NAMES.map((n, i) => (
            <div key={n} className="rm-head" data-side={i}>
              <p className="rm-name">{n}</p>
              <p className="rm-claim">{room.claim}</p>
            </div>
          ))}
        </div>

        <ol className="rm-rows">
          {room.rows.map((r, i) => (
            <li key={`${room.id}-${r.move}`} className="rm-row" data-open={open(i) || undefined}>
              {open(i) ? (
                <>
                  <div className="rm-ask"><span>{r.move}</span><p>{r.ask}</p></div>
                  <div className="rm-as" data-row={i} tabIndex={-1}>
                    {r.a.map((a, k) => <p key={NAMES[k]} className="rm-a" data-side={k}><span className="rm-who">{NAMES[k]}</span>&ldquo;{a}&rdquo;</p>)}
                  </div>
                </>
              ) : (
                <button type="button" className="rm-ask is-shut" onClick={() => { next.current = `[data-row="${i}"]`; setAsked((s) => [...s, i]); }}><span>{r.move}</span><p>{r.ask}</p><b className="bw-btn bw-btn-sm">Ask it</b></button>
              )}
            </li>
          ))}
        </ol>

        <div className="rm-end">
          {pick === null ? (
            <>
              <p className="rm-q">{early ? "Both sound right so far. Ask another, or decide now." : "Who did the work?"}</p>
              <div className="rm-act">{NAMES.map((n, i) => <button key={n} type="button" className="bw-btn" onClick={() => { next.current = "[data-end]"; setPick(i as 0 | 1); }}>{n}</button>)}</div>
            </>
          ) : (
            <>
              <p className="rm-q" data-end tabIndex={-1}>{pick === room.did && <Check aria-hidden="true" />}<span>{pick === room.did ? `You got it. ${NAMES[room.did]} did the work.` : `It was ${NAMES[room.did]}.`} <em>{room.tell}</em></span></p>
              <div className="rm-act"><button type="button" className="bw-btn" onClick={() => enter((at + 1) % ROOMS.length)}>Try {ROOMS[(at + 1) % ROOMS.length].field.toLowerCase()}</button><a href="#brief" className="rm-next">See the page your engineer gets<ArrowUpRight aria-hidden="true" /></a></div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
