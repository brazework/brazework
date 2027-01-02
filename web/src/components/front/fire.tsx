"use client";
import { useEffect, useRef } from "react";
import { calm } from "@/components/light/calm";
import { createSparks, wordsShape, type Sparks } from "@/components/front-page/sparks";

// Torch's fire, wherever a page needs it (2027-01-01). It fills the box it's put in,
// burns from the bottom of it, and its sparks write `say`. The words are always on the page too, so nothing is lost without it.
export function Fire({ say = "", stir = 0, big = false, className = "" }: { /** Letters as wide as the page. */ big?: boolean; /** What the sparks write. Nothing leaves it burning. */ say?: string; /** Any change makes it flare, such as a letter typed. */ stir?: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), sparks = useRef<Sparks | null>(null), said = useRef(say), wrote = useRef(false);
  const write = (now = false) => {
    const c = canvas.current, s = sparks.current; if (!c || !s) return;
    const text = said.current; if (!text) return s.to(null);
    const w = c.clientWidth, h = c.clientHeight, small = innerWidth < 900, N = small ? 5200 : big ? 15000 : 9000, face = getComputedStyle(c).fontFamily;
    s.to(wordsShape(N, text, (px) => `600 ${px}px ${face}`, { x: 0, y: h * (big ? 0.44 : 0.4), wide: big ? w * 0.8 : Math.min(w * 0.8, 560), px: big ? Math.min(small ? 64 : 190, h * 0.56) : Math.min(small ? 46 : 74, h * 0.24), lines: big ? 1 : 2, share: big ? 0.88 : 0.82 })); if (!now) s.feed(0.5);
  };
  useEffect(() => {
    const c = canvas.current; if (!c) return;
    const still = calm();
    const made = createSparks(c, { count: innerWidth < 900 ? 5200 : big ? 15000 : 9000, still, grain: 0.95, place: (w, h) => ({ x: w / 2, y: h * 0.9, tall: h * 0.84 }) });
    if (!made) return;
    sparks.current = made;
    let w = c.clientWidth, t = window.setTimeout(() => { wrote.current = true; write(still); }, still ? 0 : 1100);
    const ro = new ResizeObserver(() => { if (wrote.current && Math.abs(c.clientWidth - w) > 8) { w = c.clientWidth; clearTimeout(t); t = window.setTimeout(() => write(true), 200); } });
    ro.observe(c);
    return () => { clearTimeout(t); ro.disconnect(); made.stop(); sparks.current = null; wrote.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set once: `big` never changes
  }, []);
  useEffect(() => { said.current = say; if (wrote.current) write(); }, [say]);
  useEffect(() => { if (stir) sparks.current?.feed(0.3); }, [stir]);
  return <div aria-hidden="true" className={`nt-fire ${className}`}><canvas ref={canvas} /></div>;
}
