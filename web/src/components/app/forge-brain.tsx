"use client";
import { useEffect, useRef } from "react";
import { brainPoints } from "@/lib/film";
import { cn } from "@/lib/forge";

// Your record as the homepage's brain (lib/film.ts brainPoints), light enough for every page of the app: drawn
// on a plain canvas, with no 3D library. Each signed result is one bright place on it, so an empty record is a
// faint outline and a full one glows. It sways, leans to the pointer, and turns as the page scrolls. It glows in
// Brazework's ember. Still with reduced motion, and only drawn while it's on screen.

const N = 2300;
let points: Float32Array | null = null;
const places: number[] = [];
function shape() {
  if (points) return points;
  points = brainPoints(N);
  // Where results light up: spread over the outside, never two in one spot.
  for (let i = 3; i < N && places.length < 48; i += 7) {
    const at = (j: number, c: number) => points![j * 3 + c];
    if (at(i, 1) < -0.45) continue;
    if (places.every((j) => (at(i, 0) - at(j, 0)) ** 2 + (at(i, 1) - at(j, 1)) ** 2 + (at(i, 2) - at(j, 2)) ** 2 > 0.09)) places.push(i);
  }
  return points;
}

// Brazework's own ember: hot light by night, copper on paper by day. Green is only ever work a person signed.
const NIGHT = { ink: ["122 46 17 / .5", "176 70 27 / .62", "224 105 47 / .74", "255 154 85 / .86", "255 214 170 / .96"], warmth: "255 112 38", spark: "226 255 236", halo: "74 222 128", mix: "lighter" as const, warm: 0.2 };
const DAY = { ink: ["224 176 148 / .5", "212 138 98 / .6", "194 100 56 / .72", "168 73 31 / .84", "128 48 18 / .94"], warmth: "255 158 92", spark: "16 104 52", halo: "34 166 88", mix: "source-over" as const, warm: 0.26 };

// It wakes from the bottom up, like something catching fire, with a ragged edge.
const order = (i: number) => Math.min(1, Math.max(0, (points![i * 3 + 1] + 0.75) / 1.6 * 0.86 + ((i * 7919) % 97) / 97 * 0.14));

export function ForgeBrain({ lit, thinking = false, sway = 1, wake: awake = 1, from, night: dark = false, className }: { lit: number; thinking?: boolean; /** How much of it is awake, 0 to 1: the way in wakes it a step at a time (components/auth/way-panel.tsx). */ wake?: number; /** Where it wakes from when it first shows. */ from?: number; /** Night colours in both themes, on a panel that is always dark. */ night?: boolean; /** How far it turns: less where something sits on top of it. */ sway?: number; className?: string }) {
  const el = useRef<HTMLCanvasElement>(null);
  const live = useRef({ lit, thinking, awake, up: from ?? awake, wake: () => {} });
  useEffect(() => { live.current.lit = lit; live.current.thinking = thinking; live.current.awake = awake; live.current.wake(); }, [lit, thinking, awake]);

  useEffect(() => {
    const c = el.current, g = c?.getContext("2d");
    if (!c || !g) return;
    const P = shape(), still = matchMedia("(prefers-reduced-motion: reduce)");
    let W = 1, H = 1, raf = 0, on = false, t = 0, last = 0, lean = 0, to = 0, hurry = 0;
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth; H = c.clientHeight; c.width = Math.round(W * d); c.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0); draw(); };
    function draw() {
      if (!g || !c) return;
      const up = still.matches ? live.current.awake : live.current.up, night = dark || document.documentElement.dataset.theme === "dark", K = night ? NIGHT : DAY, n = Math.min(live.current.lit, places.length);
      const pull = still.matches ? 0 : Math.min(1, Math.max(0, -c.getBoundingClientRect().top / Math.max(1, H))) * sway;
      const turn = (0.3 * Math.sin(t * 0.34) + lean * 0.5) * sway - 0.3 * sway + pull * 1.7, tilt = 0.1 + pull * 0.3;
      const ca = Math.cos(turn), sa = Math.sin(turn), ct = Math.cos(tilt), st = Math.sin(tilt), k = Math.min(W / 2.45, H / 1.85) * (1 + pull * 0.12), mx = W / 2, my = H * 0.53;
      const at = (i: number) => {
        const X = P[i * 3], Y = P[i * 3 + 1], Z = P[i * 3 + 2], x = X * ca + Z * sa, z0 = -X * sa + Z * ca, y = Y * ct - z0 * st, z = Y * st + z0 * ct, f = 3.4 / (3.4 - z);
        return [mx + x * k * f, my - y * k * f, z, f] as const;
      };
      g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.globalCompositeOperation = K.mix;
      const r = k * 1.08, warm = g.createRadialGradient(mx, my, 0, mx, my, r), w = K.warm * (0.25 + 0.75 * up) * (1 + hurry * 1.6) * (1 + 0.08 * Math.sin(t * 1.3));
      warm.addColorStop(0, `rgb(${K.warmth} / ${w})`); warm.addColorStop(0.55, `rgb(${K.warmth} / ${w * 0.4})`); warm.addColorStop(1, `rgb(${K.warmth} / 0)`);
      g.fillStyle = warm; g.fillRect(0, 0, W, H);
      const bands: number[][] = [[], [], [], [], []], asleep: number[] = [];
      for (let i = 0; i < N; i++) { const [x, y, z, f] = at(i), near = Math.min(1, Math.max(0, (z + 0.75) / 1.5)); (up < 1 && order(i) > up ? asleep : bands[Math.min(4, Math.floor(near * 5))]).push(x, y, (0.4 + near * 0.75) * f * (k / 190 + 0.35)); }
      [asleep, ...bands].forEach((b, i) => {
        g.globalAlpha = i === 0 ? 0.42 : n || up < 1 || dark ? 1 : 0.6; g.fillStyle = `rgb(${K.ink[Math.max(0, i - 1)]})`; g.beginPath();
        for (let j = 0; j < b.length; j += 3) { g.moveTo(b[j] + b[j + 2], b[j + 1]); g.arc(b[j], b[j + 1], b[j + 2], 0, 6.2832); }
        g.fill();
      });
      g.globalAlpha = 1;
      for (let i = 0; i < n; i++) {
        const [x, y, z, f] = at(places[i]), near = Math.min(1, Math.max(0.2, (z + 0.75) / 1.5)), R = (13 + hurry * 8) * f * (0.86 + 0.14 * Math.sin(t * 1.7 + i * 1.9)) * (k / 190 + 0.3);
        const glow = g.createRadialGradient(x, y, 0, x, y, R);
        glow.addColorStop(0, `rgb(${K.spark} / ${0.95 * near})`); glow.addColorStop(0.28, `rgb(${K.halo} / ${0.55 * near})`); glow.addColorStop(1, `rgb(${K.halo} / 0)`);
        g.fillStyle = glow; g.beginPath(); g.arc(x, y, R, 0, 6.2832); g.fill();
      }
    }
    const loop = (now: number) => {
      raf = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now;
      hurry += ((live.current.thinking ? 1 : 0) - hurry) * Math.min(1, dt * 4);
      live.current.up += (live.current.awake - live.current.up) * Math.min(1, dt * 1.5); t += dt * (1 + hurry * 2.4); lean += (to - lean) * Math.min(1, dt * 3); draw();
      if (on && !document.hidden && !still.matches) raf = requestAnimationFrame(loop);
    };
    const wake = () => { if (still.matches) draw(); else if (on && !raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    live.current.wake = wake;
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") to = e.clientX / innerWidth - 0.5; };
    const ro = new ResizeObserver(size); ro.observe(c);
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }); io.observe(c);
    const mo = new MutationObserver(draw); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    addEventListener("pointermove", move, { passive: true }); document.addEventListener("visibilitychange", wake);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mo.disconnect(); removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", wake); };
  }, [sway, dark]);

  return <canvas ref={el} aria-hidden="true" className={cn("pointer-events-none block", className)} />;
}
