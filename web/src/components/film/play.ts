import { useEffect } from "react";
import { clamp, ramp, seen } from "@/lib/film";

// Plays a tall track's words as the page scrolls past it (film.tsx). What a child can ask for, in shares of
// the way through, 0 to 1:
//   data-in, data-out   when it appears and goes (data-rise: how far it travels, in px)
//   data-fill="a b"     its --p runs 0 to 1 between a and b (a signature writing, a line drawing)
//   data-type="a b"     its words type themselves between a and b (film.tsx Typed)
//   data-on="a"         it gets data-lit from a
// The device height keeps the smallest phones on the plain layout for good: on those the browser's own bars
// sliding away would otherwise cross the line in the middle of a scroll.
// Never on a phone: a screen that stays put while a thumb swipes reads as a page that won't scroll (2027-01-01).
export const FILM_PLAYS = "(prefers-reduced-motion: no-preference) and (min-width: 900px) and (min-height: 560px) and (min-device-height: 700px)";

export function usePlay(track: React.RefObject<HTMLElement | null>, also?: (p: number) => void) {
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const plays = matchMedia(FILM_PLAYS);
    let raf = 0, now = -1, near = false, last = 0;
    const num = (s: string | undefined) => (s ?? "").split(" ").map(Number);
    const all = (q: string) => [...el.querySelectorAll<HTMLElement>(q)];
    const shown = all("[data-in]").map((n) => ({ n, a: Number(n.dataset.in), b: Number(n.dataset.out ?? 1), rise: Number(n.dataset.rise ?? 34), live: n.matches("a,button") || !!n.querySelector("a,button,input,textarea"), was: -9 }));
    const fills = all("[data-fill]").map((n) => ({ n, r: num(n.dataset.fill), was: -1 }));
    const types = all("[data-type]").map((n) => ({ a: n.children[0] as HTMLElement, b: n.children[1] as HTMLElement, r: num(n.dataset.type), all: n.dataset.words ?? "", was: -1 }));
    const ons = all("[data-on]").map((n) => ({ n, a: Number(n.dataset.on), was: false }));
    const paint = (p: number) => {
      for (const s of shown) {
        const { opacity, shift } = seen(p, s.a, s.b), key = Math.round((opacity + shift * 2) * 1000);
        if (key === s.was) continue;
        s.was = key;
        s.n.style.opacity = opacity.toFixed(3);
        s.n.style.transform = shift ? `translate3d(0, ${(shift * s.rise).toFixed(1)}px, 0)` : "none";
        // A control nobody can see can't be reached by Tab either.
        if (s.live) s.n.inert = opacity < 0.05;
        s.n.style.pointerEvents = opacity > 0.6 ? "" : "none";
      }
      for (const f of fills) { const v = Math.round(ramp(p, f.r[0], f.r[1]) * 1000) / 1000; if (v !== f.was) { f.was = v; f.n.style.setProperty("--p", String(v)); } }
      for (const w of types) { const c = Math.round(clamp((p - w.r[0]) / (w.r[1] - w.r[0])) * w.all.length); if (c !== w.was) { w.was = c; w.a.textContent = w.all.slice(0, c); w.b.textContent = w.all.slice(c); } }
      for (const o of ons) { const v = p >= o.a; if (v !== o.was) { o.was = v; if (v) o.n.dataset.lit = ""; else delete o.n.dataset.lit; } }
      also?.(p);
    };
    // Words can change under the scroll (the visitor picks another example): type the new ones from where it is.
    const swap = new MutationObserver(() => {
      for (const w of types) { w.all = w.a.parentElement?.dataset.words ?? ""; w.was = -1; }
      if (plays.matches) paint(now); else clear();
    });
    for (const w of types) if (w.a.parentElement) swap.observe(w.a.parentElement, { attributes: true, attributeFilter: ["data-words"] });
    const clear = () => {
      for (const s of shown) { s.n.style.opacity = s.n.style.transform = s.n.style.pointerEvents = ""; s.n.inert = false; s.was = -9; }
      for (const f of fills) { f.n.style.removeProperty("--p"); f.was = -1; }
      for (const w of types) { w.a.textContent = w.all; w.b.textContent = ""; w.was = -1; }
      for (const o of ons) { o.n.dataset.lit = ""; o.was = true; }
    };
    const want = () => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
    const land = () => { now = want(); paint(now); };
    // The picture eases toward where the page is, so a notched wheel still reads as one move. By the clock, not the frame:
    // a slow phone gets there in the same time, in fewer steps.
    const step = (t: number) => {
      raf = 0;
      const to = want(), dt = Math.min(250, Math.max(8, t - (last || t - 16.7)));
      last = t;
      now = now < 0 || Math.abs(to - now) > 0.5 ? to : now + (to - now) * (1 - 0.84 ** (dt / 16.7));
      if (Math.abs(to - now) < 0.0004) now = to;
      paint(now);
      if (now !== to && near) raf = requestAnimationFrame(step); else last = 0;
    };
    const go = () => { if (!raf && near && plays.matches) raf = requestAnimationFrame(step); };
    const io = new IntersectionObserver(([e]) => { near = e.isIntersecting; if (plays.matches) { if (near) go(); else land(); } }, { rootMargin: "120px" });
    const mode = () => { cancelAnimationFrame(raf); raf = 0; if (plays.matches) land(); else clear(); };
    mode(); io.observe(el);
    addEventListener("scroll", go, { passive: true }); addEventListener("resize", go); plays.addEventListener("change", mode);
    return () => { cancelAnimationFrame(raf); io.disconnect(); removeEventListener("scroll", go); removeEventListener("resize", go); plays.removeEventListener("change", mode); };
  }, [track, also]);
}
