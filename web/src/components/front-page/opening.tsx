"use client";
import Image from "next/image";
import Link from "next/link";
import { calm } from "@/components/light/calm";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Forge } from "@/components/front-page/forge";
import { HEADLINE, HOW } from "@/components/front-page/words";

// The homepage's opening (2027-01-01). The headline, one line, one button, and a fire whose
// sparks cool into a photo of something a person really built (forge.ts), three in turn. Nothing else: what's open, what backs
// work up and the box to start all come further down. Each line of the headline glows once as the photo forms. Nothing holds
// the scroll; leaving, the photo goes back to sparks. Without motion, WebGL or JavaScript it's all there, finished.
// The photos are real projects, credited and linked; their makers aren't members, and the page says so.
type Build = { id: string; src: string; alt: string; at: readonly [number, number]; title: string; credit: { by: string; href: string; licence: string } };
const BUILDS: readonly Build[] = [
  { id: "dog", src: "/open/doggo-0.jpg", alt: "A four-legged robot standing in a stone courtyard", at: [0.5, 0.8], title: "A four-legged robot that jumps", credit: { by: "Stanford Student Robotics, MIT", href: "https://github.com/Nate711/StanfordDoggoProject", licence: "/open/licenses/doggo.txt" } },
  { id: "solar", src: "/open/mppt-0.jpg", alt: "A green power board with a copper-wound coil and large capacitors", at: [0.5, 0.3], title: "A board that turns sun into a charged battery", credit: { by: "Libre Solar, CERN-OHL-W 2.0", href: "https://github.com/LibreSolar/mppt-2420-hc", licence: "/open/licenses/mppt.txt" } },
  { id: "light", src: "/open/colorimeter-0.jpg", alt: "A dark grey colorimeter with a screen, and a cuvette of yellow liquid in front of it", at: [0.5, 0.5], title: "A lab instrument you can open up and change", credit: { by: "IO Rodeo, cropped, CC BY 4.0", href: "https://github.com/iorodeo/open_colorimeter", licence: "https://creativecommons.org/licenses/by/4.0/" } },
];
const LINES = HEADLINE.split(/(?<=\.) /);

export function Opening() {
  const top = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), shot = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), forge = useRef<Forge | null>(null);
  const pics = useRef<(HTMLImageElement | null)[]>([]);
  const [at, setAt] = useState(0);
  // 0 the fire, then a line of the headline each. 4: nothing plays, all of it is there.
  const [beat, setBeat] = useState(0), [run, setRun] = useState(0);
  const shown = useRef(0), b = BUILDS[at];

  // The photo comes apart as it leaves.
  useEffect(() => {
    let raf = 0;
    const read = () => { raf = 0; const s = shot.current; if (!s) return; const r = s.getBoundingClientRect(); forge.current?.leave((innerHeight * 0.2 - (r.top + r.height * 0.5)) / (innerHeight * 0.34)); };
    const go = () => { if (!raf) raf = requestAnimationFrame(read); };
    read(); addEventListener("scroll", go, { passive: true }); addEventListener("resize", go);
    return () => { cancelAnimationFrame(raf); removeEventListener("scroll", go); removeEventListener("resize", go); };
  }, []);

  // The fire comes once the page is up. The words never wait for it.
  useEffect(() => {
    const c = canvas.current, s = shot.current, st = stage.current;
    if (!c || !s || !st) return;
    let off = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser knows whether anything should move
    if (calm()) { setBeat(4); return; }
    const plain = () => { if (!off) { st.dataset.plain = ""; setBeat(4); } };
    void (async () => {
      try {
        const img = pics.current[0]!; await img.decode().catch(() => {});
        const { createForge } = await import("@/components/front-page/forge");
        if (off) return;
        const small = innerWidth < 900;
        const made = createForge(c, img, BUILDS[0].at, { small, radius: small ? 18 : 22, box: () => { const q = c.getBoundingClientRect(), r = s.getBoundingClientRect(); return { x: r.left - q.left, y: r.top - q.top, w: r.width, h: r.height }; } });
        if (!made) return plain();
        forge.current = made; st.dataset.live = ""; setRun(1);
      } catch { plain(); }
    })();
    return () => { off = true; forge.current?.stop(); forge.current = null; delete st.dataset.live; };
  }, []);

  const go = useCallback((i: number) => {
    const img = pics.current[i]; setAt(i);
    if (!forge.current || !img) return;
    const swap = () => { forge.current?.turn(img, BUILDS[i].at); setRun((n) => n + 1); };
    if (img.complete && img.naturalWidth) swap(); else void img.decode().then(swap, () => {});
  }, []);

  // The play: the photo, then the next build, once round.
  useEffect(() => {
    const f = forge.current;
    if (!run || !f) return;
    const first = run === 1, start = first ? 900 : 250, t: number[] = [], later = (ms: number, fn: () => void) => t.push(window.setTimeout(fn, ms));
    later(start, () => { f.make(1, first ? 2.7 : 1.9); if (first) setBeat(1); });
    if (first) { later(start + 1500, () => setBeat(2)); later(start + 3000, () => setBeat(3)); later(start + 4600, () => setBeat(4)); }
    later(start + 8200, () => { if (document.hidden || scrollY > innerHeight * 0.5 || shown.current >= BUILDS.length) return; shown.current += 1; go(shown.current % BUILDS.length); });
    return () => t.forEach(clearTimeout);
  }, [run, go]);

  return (
    <section id="top" ref={top} aria-labelledby="top-h" className="hv">
      <div className="hv-in">
        <div className="hv-say">
          <h1 id="top-h">{LINES.map((w, i) => <span key={w} data-glow={beat === i + 1 || undefined}>{w.replace("it earns", "it\u00a0earns")} </span>)}</h1>
          <p className="hv-how">{HOW}</p>
          <p className="hv-go"><Link href="/signup" className="bw-btn">Start your record</Link></p>
        </div>

        <div ref={stage} className="hv-stage" data-beat={beat}>
          <canvas ref={canvas} aria-hidden="true" />
          <article id="record" aria-label="Something a person built">
            <div ref={shot} className="hv-shot">
              {BUILDS.map((x, i) => <Image key={x.id} ref={(n) => { pics.current[i] = n; }} src={x.src} alt={i === at ? x.alt : ""} aria-hidden={i !== at || undefined} data-on={i === at || undefined} fill priority={i === 0} loading={i === 0 ? undefined : "eager"} fetchPriority={i === 0 ? "high" : "low"} sizes="(min-width: 900px) 42rem, 100vw" quality={90} style={{ objectPosition: `${x.at[0] * 100}% ${x.at[1] * 100}%` }} />)}
            </div>
            <p className="hv-title">{b.title}<small>Photo: <a href={b.credit.href} target="_blank" rel="noreferrer">{b.credit.by}</a> (<a href={b.credit.licence} target="_blank" rel="noreferrer">licence</a>). Not a Brazework member.</small></p>
          </article>
        </div>
      </div>
    </section>
  );
}
