"use client";
import { useEffect } from "react";

// Sections rise into view as you scroll (local preview, 2026-12-17). Anything marked data-reveal that
// starts below the fold is lowered and faded once the page has loaded, then lifted when it scrolls in;
// what's already on screen is never hidden, so nothing flashes. One observer for the whole page and no
// scroll listener (BRA-83: reading the scroll frame by frame stuttered on phones). Off with reduced
// motion, and without JavaScript everything simply shows.
export function RevealOnScroll() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = [...document.querySelectorAll<HTMLElement>("[data-reveal]")].filter((el) => el.getBoundingClientRect().top > innerHeight * 0.92);
    for (const el of els) el.dataset.reveal = "hidden";
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        (e.target as HTMLElement).dataset.reveal = "shown";
        io.unobserve(e.target);
      }
    }, { rootMargin: "0px 0px -8% 0px" });
    for (const el of els) io.observe(el);
    return () => io.disconnect();
  }, []);
  return null;
}
