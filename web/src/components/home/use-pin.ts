"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

// Scroll-locked scenes (redesign 2026-12). A pinned section is taller than the screen; its stage
// sticks to the top while the page scrolls through it, and how far you are picks the step. The same
// query is in home.css (.pin), so the server renders the right height. With reduced motion, or on a
// very short screen, nothing pins: the steps are plain buttons.
export const PIN_QUERY = "(prefers-reduced-motion: no-preference) and (min-height: 560px)";

export function useMedia(q: string) {
  return useSyncExternalStore(
    (f) => { const m = matchMedia(q); m.addEventListener("change", f); return () => m.removeEventListener("change", f); },
    () => matchMedia(q).matches,
    () => false,
  );
}

// `progress`: called with how far through the scene the page is (0 to 1) as it changes, for a scene
// that scrubs something with the scroll (Build it turns its model).
export function usePin(steps: number, query = PIN_QUERY, progress?: (p: number) => void) {
  const ref = useRef<HTMLElement>(null);
  const onProgress = useRef(progress);
  useEffect(() => { onProgress.current = progress; });
  const pinned = useMedia(query);
  const [step, setStep] = useState(0);
  // A step the visitor clicked holds until they scroll by hand: a smooth scroll can stop short.
  const chosen = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // --p (how far through the scene, 0 to 1) is written only for a scene whose CSS reads it
    // (data-progress), and only when it changes: a custom property on a section restyles everything
    // inside it, so writing it every frame on every scene made scrolling stutter on phones (BRA-80).
    const writes = el.hasAttribute("data-progress");
    if (!pinned) { if (writes) el.style.setProperty("--p", "1"); return; }
    let frame = 0, near = true, last = "";
    const read = () => {
      frame = 0;
      if (!near) return;
      const r = el.getBoundingClientRect();
      const len = el.offsetHeight - innerHeight;
      const p = len > 0 ? Math.min(1, Math.max(0, -r.top / len)) : 0;
      const ps = p.toFixed(3);
      if (ps === last) return;
      last = ps;
      if (writes) el.style.setProperty("--p", ps);
      onProgress.current?.(p);
      // Someone typing in the scene (the signing card) keeps their step, even if focusing the field
      // or a phone's keyboard nudges the page.
      const typing = document.activeElement instanceof HTMLInputElement && el.contains(document.activeElement);
      if (!chosen.current && !typing) setStep(Math.min(steps - 1, Math.floor(p * steps)));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    const byHand = () => { chosen.current = false; };
    // Only a scene on or near the screen reads its position.
    const io = new IntersectionObserver(([e]) => { near = e.isIntersecting; if (near) onScroll(); }, { rootMargin: "50% 0px" });
    io.observe(el);
    read();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    addEventListener("wheel", byHand, { passive: true });
    addEventListener("touchstart", byHand, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll);
      removeEventListener("wheel", byHand); removeEventListener("touchstart", byHand);
    };
  }, [pinned, steps]);

  // Choosing a step: show it, and while pinned, scroll to its stretch so the page agrees.
  const go = useCallback((k: number) => {
    setStep(k);
    const el = ref.current;
    if (!pinned || !el) return;
    chosen.current = true;
    const top = el.getBoundingClientRect().top + scrollY;
    const len = el.offsetHeight - innerHeight;
    scrollTo({ top: top + (len * (k + 0.5)) / steps, behavior: "smooth" });
  }, [pinned, steps]);

  return { ref, pinned, step, go };
}
