"use client";
import Image from "next/image";
import { useState } from "react";
import type { OpenProject } from "@/lib/open-projects";

/** The work and what happened to it, together: pick a line of the story and the photo it's about comes up. */
export function OpenStory({ p, children }: { p: OpenProject; children: React.ReactNode }) {
  const [n, setN] = useState(0);
  return (
    <>
      <div className="pj-top pane">
        <div className="pj-look">
          <Image key={n} src={p.photos[n].src} alt={p.photos[n].alt} fill priority unoptimized sizes="(min-width: 52rem) 50vw, 100vw" className="op-photo" />
          <p className="op-note glass-over" role="status">{p.photos[n].note}</p>
        </div>
        <div className="pj-say">{children}
          <ol className="op-story">{p.story.map((s) => <li key={s.label} data-on={s.photo === n || undefined}>{s.photo === undefined ? <div><b>{s.label}</b>{s.text}</div> : <button type="button" aria-pressed={s.photo === n} onClick={() => setN(s.photo!)}><b>{s.label}</b>{s.text}</button>}</li>)}</ol>
        </div>
      </div>
      {p.photos.length > 1 && <div className="op-strip" role="group" aria-label="Photos">
        {p.photos.map((x, i) => <button key={x.src} type="button" aria-pressed={i === n} aria-label={x.note} onClick={() => setN(i)}><Image src={x.src} alt="" fill unoptimized sizes="9rem" /></button>)}
      </div>}
    </>
  );
}
