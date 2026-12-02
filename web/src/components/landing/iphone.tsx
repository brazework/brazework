"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/forge";
import { useReducedMotion } from "@/lib/use-reduced-motion";

// An iPhone 17 Pro, drawn to its real proportions (landing story, 2026-12-01). Everything is measured
// in points, the unit iOS lays out in, and one point is `--u` (globals.css .iphone): the body is
// 434 × 905 pt (71.9 × 150 mm), the screen 402 × 874 pt with 62 pt corners, the Dynamic Island
// 126 × 37.33 pt, 11 pt from the top, the home indicator 139 × 5 pt, 8 pt from the bottom, and the
// Action button, volume buttons, side button and Camera Control sit where they do on the phone.
//
// What's on the screen is laid out 300 px wide (the size the story screens are drawn at, screens.tsx)
// and scaled to the glass in one transform, so text keeps the proportions of an iPhone set to a
// slightly larger text size, the way it reads best at a glance.
//
// The Dynamic Island does what it does on an iPhone: idle, it's the pill; with a Live Activity it
// grows to hold a small icon either side; when something happens (a signature lands, Torch saves) it
// springs open into an alert for a moment, then settles back to the Live Activity. With reduced
// motion it goes straight to the Live Activity.

export type Island = {
  /** The Live Activity's leading icon, sized in em (the island's text is 13 pt). */
  lead: React.ReactNode;
  /** Its trailing view: a few characters or an icon. */
  trail?: React.ReactNode;
  /** When set, the island opens as an alert first, with this title and `sub`. */
  title?: string;
  sub?: string;
};

const ALERT_MS = 2800;

export function IPhone({ label, island, islandKey, className, children }: {
  label: string;
  island?: Island | null;
  /** Changes whenever the island should announce again (a new step, a new answer). */
  islandKey?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const fig = useRef<HTMLElement>(null);
  const still = useReducedMotion();
  // The island alert closes itself: remember which announcement has already played.
  const [played, setPlayed] = useState<string | undefined>(undefined);
  const key = islandKey ?? island?.title;
  const phase = !island ? "idle" : island.title && !still && played !== key ? "alert" : "live";
  useEffect(() => {
    if (phase !== "alert") return;
    const t = window.setTimeout(() => setPlayed(key), ALERT_MS);
    return () => window.clearTimeout(t);
  }, [phase, key]);

  // The screen's scale comes from CSS (tan(atan2()) of the device's width, globals.css); where a
  // browser can't work that out, measure it here instead.
  useEffect(() => {
    const el = fig.current;
    if (!el || CSS.supports("scale", "tan(atan2(100cqw, 300px))")) return;
    const ro = new ResizeObserver(([e]) => el.style.setProperty("--s", String(e.contentRect.width / 323.88)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <figure ref={fig} aria-label={label} className={cn("iphone", className)}>
      {/* The only direct child, so the screen and its pages are one block to tests and readers. */}
      <div className="iphone-body">
        <span aria-hidden="true" className="iphone-btn" data-b="action" />
        <span aria-hidden="true" className="iphone-btn" data-b="up" />
        <span aria-hidden="true" className="iphone-btn" data-b="down" />
        <span aria-hidden="true" className="iphone-btn" data-b="side" />
        <span aria-hidden="true" className="iphone-btn" data-b="camera" />
        <div className="iphone-bezel">
          <div className="iphone-screen">
            <div className="iphone-content">{children}</div>
            <div aria-hidden="true" className="iphone-status">
              <span className="iphone-time">9:41</span>
              <span />
              <span className="iphone-icons">
                <svg viewBox="0 0 18 12"><rect x="0" y="8" width="3.2" height="4" rx="0.9" /><rect x="4.9" y="5.6" width="3.2" height="6.4" rx="0.9" /><rect x="9.8" y="3" width="3.2" height="9" rx="0.9" /><rect x="14.7" y="0" width="3.2" height="12" rx="0.9" /></svg>
                <svg viewBox="0 0 16 12"><path d="M8 2.3c2.4 0 4.6.9 6.2 2.5l1.3-1.3A10.6 10.6 0 0 0 8 .5C5.1.5 2.5 1.6.5 3.5l1.3 1.3A8.7 8.7 0 0 1 8 2.3Zm0 3.6c1.4 0 2.6.5 3.6 1.4l1.3-1.3A7 7 0 0 0 8 4.1c-1.9 0-3.6.7-4.9 1.9l1.3 1.3c1-.9 2.2-1.4 3.6-1.4Zm0 3.6c.5 0 .9.2 1.2.5L8 11.5 6.8 10c.3-.3.7-.5 1.2-.5Z" /></svg>
                <span className="iphone-battery"><span /></span>
              </span>
            </div>
            <div aria-hidden={phase === "alert" ? undefined : true} role={phase === "alert" ? "status" : undefined} className="iphone-island" data-phase={phase}>
              {island && (
                <>
                  <span className="iphone-island-lead">{island.lead}</span>
                  {island.trail && <span className="iphone-island-trail">{island.trail}</span>}
                  {island.title && (
                    <span className="iphone-island-alert">
                      <span className="iphone-island-icon">{island.lead}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{island.title}</span>
                        {island.sub && <span className="block truncate opacity-70">{island.sub}</span>}
                      </span>
                    </span>
                  )}
                </>
              )}
            </div>
            <span aria-hidden="true" className="iphone-home" />
            <span aria-hidden="true" className="iphone-glare" />
          </div>
        </div>
      </div>
    </figure>
  );
}
