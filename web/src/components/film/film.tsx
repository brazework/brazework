"use client";
import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import type { BuildId } from "@/components/landing/cad/models";
import { cn } from "@/lib/forge";
import { lookAt, type Look, type Shot } from "@/lib/film";
import type { FilmLab } from "./engine";
import { FILM_PLAYS, usePlay } from "./play";
import "./film.css";

// One continuous shot the scroll plays (2026-12-29): a tall track whose stage stays in view while the page
// moves past it. The page itself always scrolls freely (BRA-118): nothing locks, snaps or waits. The words
// are ordinary HTML that says when it's on (<Act>, data-in and data-out below); the 3D behind them follows
// the same scroll (engine.ts). One listener per film, and only the film's own elements are ever written to,
// never the root (BRA-80). With reduced motion, on a very short screen or without JavaScript, film.css lays
// the acts out one under another and the machine stands still, finished. play.ts says what a child can ask for.

type Hands = { light: (place: number) => void; feed: (n: number) => void; follow: (fn: (p: number) => void) => () => void };
const Lights = createContext<Hands>({ light: () => {}, feed: () => {}, follow: () => () => {} });
/** Light one of the brain's places (lib/film.ts PLACES_LIT), or -1 for none; feed the machine, 0 to 1, until it's whole; or
    follow the film, called with how far in it is. */
export const useFilmLight = () => useContext(Lights);

type Props = {
  build: BuildId;
  shots: Shot[];
  /** Where it stands on a phone, laid over `shots`: only what differs. */
  phone?: Shot[];
  /** The track's height in screens. */
  screens?: number;
  callouts?: Record<string, string>;
  /** The machine turns into the brain. */
  brain?: boolean;
  /** The look it holds when nothing moves. */
  still?: Partial<Look>;
  /** Where a link to a moment lands (#how): that far into the film. On the track, which scrolls; the stage doesn't. */
  marks?: Record<string, number>;
  /** Two of the machine: the second is only a claim (lib/film.ts `apart`, `hollow`). */
  twin?: boolean;
  id?: string;
  className?: string;
  children: React.ReactNode;
};

/** The finished machine as someone types: warmth and sparks while they do, and it settles when they stop. */
const fed = (L: Look, n: number, rush: number): Look => ({ ...L, explode: L.explode * (1 - n), heat: Math.max(L.heat, rush * 0.7), sparks: Math.max(L.sparks, Math.min(1, rush * 3)) });

export function Film({ build, shots, phone, screens = 4, callouts = {}, marks = {}, brain = false, twin = false, still, id, className, children }: Props) {
  const track = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null), fire = useRef<HTMLDivElement>(null);
  const tags = useRef<Record<string, HTMLSpanElement | null>>({});
  const lab = useRef<FilmLab | null>(null), at = useRef(0), waiting = useRef(-2);
  const fuel = useRef({ to: 0, now: 0 });
  const following = useRef(new Set<(p: number) => void>());
  const lights = useMemo<Hands>(() => ({
    light: (n: number) => { waiting.current = n; lab.current?.light(n); },
    feed: (n: number) => { fuel.current.to = n; lab.current?.wake(); },
    follow: (fn) => { const all = following.current; all.add(fn); fn(at.current); return () => { all.delete(fn); }; },
  }), []);

  const playing = useMemo(() => (p: number) => {
    at.current = p;
    following.current.forEach((fn) => fn(p));
    if (!fire.current) return;
    const L = lookAt(shots, p);
    fire.current.style.opacity = Math.max(0, 0.42 + L.heat * 0.58 - L.dust * 0.3).toFixed(3);
  }, [shots]);
  usePlay(track, playing);

  // The picture. After first paint and the page's own work, not before.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let gone = false;
    const still_ = !matchMedia(FILM_PLAYS).matches, narrow = matchMedia("(max-width: 899px)");
    const start = async () => {
      try {
        const { createFilm } = await import("./engine");
        if (gone) return;
        const both = phone ? [...shots.map((s) => { const o = { ...s }; for (const k of new Set(phone.flatMap((x) => Object.keys(x)))) if (k !== "at") delete o[k as keyof Look]; return o; }), ...phone].sort((a, b) => a.at - b.at) : shots;
        const hold: Look = { ...lookAt(shots, 1), draw: 0, solid: 1, explode: 0, heat: 0.12, dust: 0, sparks: 0, turn: 0, tilt: 1.18, labels: 0, ...(narrow.matches ? { x: 0, y: 0.33, zoom: 1.05 } : { x: 0.21, y: 0.02, zoom: 1.25 }), ...still };
        const first = Object.keys(callouts)[0], taken: number[] = [];
        lab.current = createFilm(el, {
          build, still: still_, night: () => document.documentElement.dataset.theme === "dark", small: narrow.matches, brain, twin,
          look: () => {
            const L = still_ ? hold : lookAt(narrow.matches ? both : shots, at.current), f = fuel.current;
            f.now = still_ ? f.to : f.now + (f.to - f.now) * 0.07;
            return f.now < 0.002 ? L : fed(L, f.now, Math.abs(f.to - f.now));
          },
          place: (key, x, y, show, right) => {
            const c = tags.current[key];
            if (!c) return;
            c.style.opacity = show.toFixed(2);
            if (show < 0.01) return;
            c.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
            // The words stand beside their dot, inside the stage, and never on top of each other.
            const word = c.lastElementChild as HTMLElement, w = el.clientWidth;
            const wide = Number(word.dataset.w) || Number((word.dataset.w = String(word.offsetWidth)));
            if (key === first) taken.length = 0;
            const to = Math.min(w - 10 - wide, Math.max(10, (right && x + wide + 24 < w) || x < wide + 24 ? x + 16 : x - 16 - wide));
            let top = y - 13;
            while (taken.some((k) => Math.abs(k - top) < 30)) top += 30;
            taken.push(top);
            word.style.transform = `translate3d(${(to - x).toFixed(1)}px, ${(top - y).toFixed(1)}px, 0)`;
          },
        });
        if (waiting.current > -2) lab.current.light(waiting.current);
        el.dataset.state = "ready";
      } catch { if (!gone) el.dataset.state = "failed"; }
    };
    const idle = "requestIdleCallback" in window;
    const wait = idle ? window.requestIdleCallback(() => void start(), { timeout: 900 }) : window.setTimeout(() => void start(), 200);
    return () => { gone = true; if (idle) window.cancelIdleCallback(wait); else window.clearTimeout(wait); lab.current?.dispose(); lab.current = null; };
    // The callouts are written once, with the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build, shots, phone, brain, twin, still]);

  return (
    <Lights value={lights}>
      <div ref={track} id={id} data-film={build} className={cn("film", className)} style={{ "--screens": screens } as React.CSSProperties}>
        {Object.entries(marks).map(([k, at]) => <span key={k} id={k} aria-hidden="true" className="film-mark" style={{ "--at": at } as React.CSSProperties} />)}
        <div className="film-stage">
          <div ref={fire} aria-hidden="true" className="film-fire" />
          <div ref={host} aria-hidden="true" data-state="waiting" className="film-canvas" />
          <div aria-hidden="true" className="film-tags">
            {Object.entries(callouts).map(([key, text]) => <span key={key} ref={(n) => { tags.current[key] = n; }} className="film-tag"><i /><b>{text}</b></span>)}
          </div>
          {children}
        </div>
      </div>
    </Lights>
  );
}

/** The same tall track and held stage without the 3D: a scene the scroll plays. */
export function Scene({ screens = 3, id, labelledby, className, children }: { screens?: number; id?: string; labelledby?: string; className?: string; children: React.ReactNode }) {
  const track = useRef<HTMLElement>(null);
  usePlay(track);
  return (
    <section ref={track} id={id} aria-labelledby={labelledby} className={cn("film film-flat", className)} style={{ "--screens": screens } as React.CSSProperties}>
      <div className="film-stage">{children}</div>
    </section>
  );
}

/** One moment of the film. The first is on from the start (`from` 0). */
export function Act({ from, to, className, children, ...rest }: { from: number; to: number; className?: string; children: React.ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} data-in={from} data-out={to} data-first={from <= 0 || undefined} className={cn("film-act", className)}>{children}</div>;
}

/** Words that type themselves as the scroll passes. All there for a screen reader and without the film. */
export function Typed({ words, from, to, className }: { words: string; from: number; to: number; className?: string }) {
  return <span className={className}><span className="sr-only">{words}</span><span aria-hidden="true" data-type={`${from} ${to}`} data-words={words} className="film-typed"><span>{words}</span><span className="film-ahead" /></span></span>;
}
