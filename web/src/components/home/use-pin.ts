"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

// A scene's steps (BRA-83). Scenes used to lock to the scroll: a section several screens tall whose
// stage stuck while a scroll listener picked the step, frame by frame. That stuttered, worst on
// phones and on the iPhone scenes. Now nothing reads the scroll: a scene plays its steps by itself
// while it's on screen, the way the hero's deck turns, holds while the visitor points at it or works
// in it, and stops for good once they pick a step. Each scene chooses where it can autoplay.
// The landing stacks scenes with CSS on desktop. The step buttons also work without autoplay.
export const PIN_QUERY = "(prefers-reduced-motion: no-preference)";
export const DESKTOP_MOTION = `(min-width: 1024px) and ${PIN_QUERY}`;

export function useMedia(q: string) {
  return useSyncExternalStore(
    (f) => { const m = matchMedia(q); m.addEventListener("change", f); return () => m.removeEventListener("change", f); },
    () => matchMedia(q).matches,
    () => false,
  );
}

// `hold`: how long each step shows before the next, in ms. `query`: when the scene plays at all.
export function usePin(steps: number, query = PIN_QUERY, hold = 4600) {
  const ref = useRef<HTMLElement>(null);
  const plays = useMedia(query);
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState(false);
  const [held, setHeld] = useState(false);
  // Once the visitor picks a step it's theirs: the scene stops playing by itself.
  const [chosen, setChosen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    // Pointing at it, or working in it (focus, typing), holds the step.
    const on = () => setHeld(true), off = () => setHeld(false);
    const blur = (e: FocusEvent) => { if (!el.contains(e.relatedTarget as Node | null)) setHeld(false); };
    el.addEventListener("pointerenter", on); el.addEventListener("pointerleave", off);
    el.addEventListener("focusin", on); el.addEventListener("focusout", blur);
    return () => {
      io.disconnect();
      el.removeEventListener("pointerenter", on); el.removeEventListener("pointerleave", off);
      el.removeEventListener("focusin", on); el.removeEventListener("focusout", blur);
    };
  }, []);

  const playing = plays && seen && !held && !chosen && steps > 1;
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setStep((k) => (k + 1) % steps), hold);
    return () => clearTimeout(t);
  }, [playing, step, steps, hold]);

  const go = useCallback((k: number) => { setChosen(true); setStep(k); }, []);

  return { ref, playing, step, go };
}
