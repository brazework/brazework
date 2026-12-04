"use client";
import { useEffect, useRef } from "react";
import { DESKTOP_MOTION, useMedia } from "./use-pin";

// On desktop with motion enabled, scenes stack (BRA-83). Each sticks as it reaches its end, and
// the next one slides up over it: plain CSS position: sticky (home.css .bw-stack), so the browser
// scrolls it on the compositor and nothing runs per frame. A card taller than the screen sticks
// only once its bottom reaches the bottom of the screen (a negative --stick), so all of it is read
// before the next covers it. The heights are measured when they change, never on scroll.
export function SceneStack({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const stack = useMedia(DESKTOP_MOTION);
  useEffect(() => {
    const el = ref.current;
    if (!el || !stack) return;
    const cards = [...el.children] as HTMLElement[];
    const fit = () => { for (const c of cards) c.style.setProperty("--stick", `${Math.min(0, innerHeight - c.offsetHeight)}px`); };
    const ro = new ResizeObserver(fit);
    for (const c of cards) ro.observe(c);
    addEventListener("resize", fit);
    fit();
    return () => { ro.disconnect(); removeEventListener("resize", fit); };
  }, [stack]);
  return <div ref={ref} className="bw-stack">{children}</div>;
}
