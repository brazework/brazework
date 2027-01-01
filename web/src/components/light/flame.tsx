"use client";
import { useEffect, useRef } from "react";
import { createSparks, type Sparks } from "@/components/front-page/sparks";
import { cn } from "@/lib/forge";

/** Torch, burning out of sparks: the flame from the homepage, wherever Torch is the one speaking. `dark` is for a stage that's dark by day too. `busy` feeds it. */
export function Flame({ size = 132, busy = false, dark = false, label, className }: { size?: number; busy?: boolean; dark?: boolean; label?: string; className?: string }) {
  const c = useRef<HTMLCanvasElement>(null), s = useRef<Sparks | null>(null);
  useEffect(() => {
    if (!c.current) return;
    const made = (s.current = createSparks(c.current, { count: Math.round(size * 26), still: matchMedia("(prefers-reduced-motion: reduce)").matches, night: dark, grain: Math.max(0.42, size / 230), place: (w, h) => ({ x: w / 2, y: h * 0.84, tall: h * 0.68 }) }));
    return () => { made?.stop(); s.current = null; };
  }, [size, dark]);
  useEffect(() => { s.current?.feed(busy ? 1 : 0.4); if (!busy) return; const t = window.setInterval(() => s.current?.feed(0.7), 600); return () => window.clearInterval(t); }, [busy]);
  return <span className={cn("flame", className)} style={{ width: size, height: size }} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}><canvas ref={c} /></span>;
}
