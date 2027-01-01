"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/forge";
import { light, ROOM, type Mood } from "./embers";

// Torch, Brazework's AI, as what it's named after: a small flame made of sparks, with sparks drifting around it (2027-01-01).
// It's the homepage's fire at the size of an icon; where there's room for the real thing, components/light/flame.tsx
// burns it. It moves gently, burns brighter while Torch thinks, and stands still for anyone who turned motion off. Until the
// page has woken up, the same flame stands there drawn in dots (light.css), so it's never an empty space. The component keeps its
// old name (Ember) in code; what people call the assistant is set in copy (docs/naming.md).
export type EmberMood = Mood;
const OUT = `${((1 - ROOM) / 2) * 100}%`, WIDE = `${ROOM * 100}%`;

export function Ember({ mood = "idle", size = 48, className, label }: { mood?: EmberMood; size?: number; className?: string; label?: string }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const el = c.current; if (!el) return; const out = light(el, size, mood); el.parentElement?.setAttribute("data-lit", ""); return out; }, [size, mood]);
  return (
    <span className={cn("ember inline-block shrink-0", `ember-${mood}`, className)} style={{ width: size, height: size }} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <canvas ref={c} style={{ left: OUT, top: OUT, width: WIDE, height: WIDE }} />
    </span>
  );
}
