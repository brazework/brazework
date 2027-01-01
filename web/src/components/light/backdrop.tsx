"use client";
import { useEffect, useRef } from "react";
import { startAir } from "./air";

/** Night, whichever way it was chosen. */
export const isNight = () => { const t = document.documentElement.dataset.theme; return t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches); };

/** The ground every page stands on (2027-01-01). It's in the root layout and stays put as you
 *  move between pages. The light itself is CSS (light.css), so it's there from the first paint; the sparks join after. */
export function Backdrop() {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!c.current) return;
    const air = startAir(c.current, { still: matchMedia("(prefers-reduced-motion: reduce)").matches, isNight, quiet: () => !!document.querySelector(".app-backdrop") });
    return () => air?.stop();
  }, []);
  return <div className="lit" aria-hidden="true"><canvas ref={c} /></div>;
}

/** Something was just lit: the sparks behind the page quicken for a moment. */
export const spark = () => { window.dispatchEvent(new Event("brazework:spark")); };
