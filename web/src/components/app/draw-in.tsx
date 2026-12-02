"use client";
import { useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { cn } from "@/lib/forge";

// Charts draw in once, the first time they're on screen (globals.css "Charts draw in"), like the record
// timeline's lanes: bars grow from their base, bar lists fill from the left, a ring's arc draws round.
// It marks the box `data-draw="wait"` until then and `"go"` after. Without JavaScript, with reduced
// motion or in print, the CSS shows them finished.
export function DrawIn({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -48px 0px" });
  const reduce = useReducedMotion();
  return <div ref={ref} data-draw={reduce ? undefined : inView ? "go" : "wait"} className={cn(className)}>{children}</div>;
}
