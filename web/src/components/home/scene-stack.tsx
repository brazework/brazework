"use client";

import { DESKTOP_MOTION, usePin } from "./use-pin";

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

// A scene's steps, without touching the scroll (BRA-118). Scenes used to pin while the scroll picked
// their step, so scrolling flipped between options instead of moving down the page. Now the page
// always scrolls; on a laptop a scene plays its steps by itself while on screen (use-pin.ts; on a
// phone only a tap moves them), holds while
// the visitor points at it or works in it, and stops for good once they pick a step.
export function useScrollScene<T extends HTMLElement>(steps: number, _opts: { belowNav?: boolean } = {}) {
  void _opts;
  const { ref, playing, step, go } = usePin(steps, DESKTOP_MOTION, 5200);
  return { ref: ref as React.RefObject<T | null>, playing, step, go };
}
