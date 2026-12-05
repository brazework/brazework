"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PIN_QUERY, useMedia } from "./use-pin";

export function ScrollTrack({ children }: { children: React.ReactNode }) {
  return <div className="bw-scroll-track">{children}</div>;
}

export function SceneCount({ step, total, go, names }: { step: number; total: number; go: (step: number) => void; names?: readonly string[] }) {
  return (
    <div role="group" aria-label="Scene steps" className="bw-scene-count">
      {Array.from({ length: total }, (_, index) => (
        <button key={index} type="button" aria-label={`Step ${index + 1} of ${total}${names?.[index] ? `, ${names[index]}` : ""}`} aria-current={index === step ? "step" : undefined} onClick={() => go(index)}>
          {String(index + 1).padStart(2, "0")}
        </button>
      ))}
    </div>
  );
}

// The browser pins the visual. Only an intersecting track reads scroll, once per frame, and
// React updates only when the reader crosses a step boundary.
export function useScrollScene<T extends HTMLElement>(steps: number, { belowNav = false } = {}) {
  const ref = useRef<T>(null);
  const motion = useMedia(PIN_QUERY);
  const [step, setStep] = useState(0);
  const current = useRef(0);
  const bounds = useRef<{ track: HTMLElement; travel: number; top: number } | null>(null);
  const selectionScroll = useRef<number | null>(null);

  const show = useCallback((next: number) => {
    if (next === current.current) return;
    current.current = next;
    setStep(next);
  }, []);

  useEffect(() => {
    const stage = ref.current;
    const track = stage?.parentElement;
    if (!motion || !stage || !track?.classList.contains("bw-scroll-track")) return;
    const nav = belowNav ? document.querySelector<HTMLElement>("[data-home-nav]") : null;
    let frame = 0;
    let watching = false;
    const sync = () => {
      frame = 0;
      const layout = bounds.current;
      if (!layout) return;
      const distance = layout.top - track.getBoundingClientRect().top;
      if (selectionScroll.current !== null) {
        if (Math.abs(window.scrollY - selectionScroll.current) < 28 || distance <= 0) return;
        selectionScroll.current = null;
      }
      show(Math.max(0, Math.min(steps - 1, Math.floor(distance / layout.travel * steps))));
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const fit = () => {
      // Use the small viewport for the hero so the browser toolbar does not move the deck or its steps.
      const stableHeight = belowNav ? parseFloat(getComputedStyle(track, "::before").height) : 0;
      const height = stableHeight > 0 ? stableHeight : window.innerHeight;
      const navBottom = (nav?.offsetHeight ?? 0) + 12;
      const free = height - navBottom - stage.offsetHeight;
      // Let the page flow normally if zoom or a very short viewport leaves no room to pin.
      if (belowNav && free < 0) {
        bounds.current = null;
        selectionScroll.current = null;
        delete track.dataset.scrollActive;
        return;
      }
      const top = belowNav ? navBottom + Math.floor(free / 2) : Math.min(0, height - stage.offsetHeight);
      const travel = steps * Math.max(110, Math.min(205, height * 0.21));
      bounds.current = { track, top, travel };
      track.style.setProperty("--scene-top", `${top}px`);
      track.style.setProperty("--scene-travel", `${travel}px`);
      track.dataset.scrollActive = "";
      if (watching) queue();
    };
    const view = new IntersectionObserver(([entry]) => {
      watching = entry.isIntersecting;
      if (watching) {
        window.addEventListener("scroll", queue, { passive: true });
        queue();
      } else {
        window.removeEventListener("scroll", queue);
        queue();
      }
    });
    const size = new ResizeObserver(fit);
    size.observe(stage);
    fit();
    view.observe(track);
    window.addEventListener("resize", fit);
    return () => {
      view.disconnect();
      size.disconnect();
      window.removeEventListener("resize", fit);
      window.removeEventListener("scroll", queue);
      cancelAnimationFrame(frame);
      bounds.current = null;
      selectionScroll.current = null;
      delete track.dataset.scrollActive;
      track.style.removeProperty("--scene-top");
      track.style.removeProperty("--scene-travel");
    };
  }, [belowNav, motion, show, steps]);

  const go = useCallback((next: number) => {
    show(next);
    const layout = bounds.current;
    if (!layout) return;
    const start = layout.track.getBoundingClientRect().top - layout.top + window.scrollY;
    const target = start + (next + 0.5) * layout.travel / steps;
    selectionScroll.current = target;
    window.scrollTo({ top: target, behavior: "instant" });
  }, [show, steps]);

  return { ref, step, go };
}
