"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

// A section that pins and plays as you scroll (premium landing, 2026-11-27), the way the hero does.
// On a laptop with motion allowed, the section is taller than the screen, its inside sticks, and how
// far you've scrolled through it picks the step (`at`) and sets --p (0 to 1) and --seam on the
// section for CSS to follow. Anywhere else nothing pins: the steps are buttons (`go`), and --p
// follows the chosen step. Clicking a step while pinned scrolls to it, so the page and step agree.

const RUN = "(min-width: 1024px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)";
// `phone: true` (the /schools journey, 2026-12-01): pins on a phone too, wherever the screen is tall
// enough to hold the section and motion is allowed.
const RUN_ANY = "(min-height: 760px) and (prefers-reduced-motion: no-preference)";
const query = (q: string) => (f: () => void) => { const m = matchMedia(q); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };
const subscribe = query(RUN), subscribeAny = query(RUN_ANY);
export const usePinned = (phone = false) => useSyncExternalStore(phone ? subscribeAny : subscribe, () => matchMedia(phone ? RUN_ANY : RUN).matches, () => false);

export function useScrollRun(steps: number, { phone = false }: { phone?: boolean } = {}) {
  const pinned = usePinned(phone);
  const run = useRef<HTMLElement>(null);
  const [at, setAt] = useState(0);
  const quietUntil = useRef(0);

  useEffect(() => {
    if (pinned) return;
    const p = String(steps > 1 ? at / (steps - 1) : 1);
    run.current?.style.setProperty("--p", p);
    run.current?.style.setProperty("--seam", String((at + 1) / steps));
  }, [pinned, at, steps]);

  useEffect(() => {
    if (!pinned) return;
    // Only while the run is on or near the screen, and only when the value moves (BRA-80): a custom
    // property on the run restyles everything inside it.
    let frame = 0, near = true, last = "";
    const read = () => {
      frame = 0;
      const el = run.current;
      if (!el || !near) return;
      const length = el.offsetHeight - innerHeight;
      const p = length > 0 ? Math.min(1, Math.max(0, -el.getBoundingClientRect().top / length)) : 0;
      const ps = p.toFixed(3);
      if (ps === last) return;
      last = ps;
      el.style.setProperty("--p", ps);
      el.style.setProperty("--seam", ps);
      if (performance.now() >= quietUntil.current) setAt(Math.min(steps - 1, Math.floor(p * steps)));
    };
    const on = () => { if (!frame) frame = requestAnimationFrame(read); };
    const io = new IntersectionObserver(([e]) => { near = e.isIntersecting; if (near) on(); }, { rootMargin: "50% 0px" });
    if (run.current) io.observe(run.current);
    read();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { cancelAnimationFrame(frame); io.disconnect(); removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, [pinned, steps]);

  // `within`: where in the step's stretch to land (0 its start, 0.5 its middle).
  const go = useCallback((k: number, within = 0.5) => {
    setAt(k);
    const el = run.current;
    if (!pinned || !el) return;
    const length = el.offsetHeight - innerHeight;
    quietUntil.current = performance.now() + 900;
    scrollTo({ top: el.getBoundingClientRect().top + scrollY + (length * (k + within)) / steps, behavior: "smooth" });
  }, [pinned, steps]);

  return { run, pinned, at, go };
}

// Whether the phone scenes play (globals.css "Phone scenes"; the same test): a phone held upright and
// tall enough, motion allowed, and a browser with scroll timelines. Then CSS plays How it works and
// the comparison as locked decks, and the script's own phone animation stands aside.
const PHONE_SCENE = "(max-width: 767px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)";
const subscribePhone = (f: () => void) => { const m = matchMedia(PHONE_SCENE); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };
export const usePhoneScene = () => useSyncExternalStore(subscribePhone, () => matchMedia(PHONE_SCENE).matches && CSS.supports("animation-timeline: view()"), () => false);
