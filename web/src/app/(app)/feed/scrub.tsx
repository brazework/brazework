"use client";
import Image from "next/image";
import { useState } from "react";
import type { Take } from "./takes";

/** A build you can slide through, from the first time it was shown to the latest. Opens on the post you're reading. */
export function Scrub({ takes, at, alt }: { takes: Take[]; at: string; alt: string }) {
  const start = Math.max(0, takes.findIndex((t) => t.post === at));
  const [n, setN] = useState(start), max = takes.length - 1, i = Math.round(n), t = takes[i];
  return (
    <div className="scr">
      {takes.map((x, k) => <Image key={x.post} src={x.src} alt={k === i ? `${alt}, ${x.when}` : ""} aria-hidden={k !== i} fill unoptimized sizes="(min-width: 54rem) 54rem, 100vw" style={{ opacity: Math.max(0, 1 - Math.max(0, k - n)), zIndex: k }} />)}
      <div className="scr-bar glass-over">
        <p><b>{t.when}</b> {t.line}</p>
        <input type="range" min={0} max={max} step={0.01} value={n} aria-label={`Slide through this build, ${takes.length} versions`} aria-valuetext={`${i + 1} of ${takes.length}, ${t.when}: ${t.line}`} onChange={(e) => setN(Number(e.target.value))} onPointerUp={() => setN(i)} onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); setN(Math.min(max, Math.max(0, i + d))); } }} style={{ "--at": `${(n / max) * 100}%` } as React.CSSProperties} />
      </div>
    </div>
  );
}
