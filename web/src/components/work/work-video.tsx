"use client";
import { Maximize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "./cover.css";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
type State = "loading" | "ready" | "lost" | "unplayable";
const WHY: Partial<Record<State, string>> = { lost: "This didn't finish uploading, so there is nothing to play.", unplayable: "This browser can't play this kind of video. Try Safari, or save it as an MP4." };

/** A video of someone's work, filling the box it's in. On a card it shows a real frame and plays silently while you point at it;
 *  `live` has its own controls and shows the whole picture, upright or wide. `under`: what a card shows until its frame is there. */
export function WorkVideo({ src, alt, live = false, frame = false, sound = "", poster, under, onLost }: { /** It never finished uploading. */ onLost?: () => void; src: string; alt: string; live?: boolean; /** Not in a box already: it takes the shape of the video. */ frame?: boolean; /** A recording with no picture: its name. */ sound?: string; poster?: string; under?: React.ReactNode }) {
  const el = useRef<HTMLVideoElement | null>(null), box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>("loading"), [on, setOn] = useState(false), [quiet, setQuiet] = useState(false), [at, setAt] = useState(0), [long, setLong] = useState(0), [shape, setShape] = useState(16 / 9);
  const start = src.includes("#") || src.startsWith("blob:") ? src : `${src}#t=0.1`;
  // Why it won't play: it isn't there, or this browser doesn't know the format.
  const failed = () => { void fetch(src, { headers: { range: "bytes=0-1" } }).then((r) => { void r.body?.cancel(); setState(r.ok ? "unplayable" : "lost"); if (!r.ok) onLost?.(); }, () => setState("lost")); };
  const loaded = (v: HTMLVideoElement) => { setLong(Number.isFinite(v.duration) ? v.duration : 0); if (sound) setState("ready"); else if (v.videoWidth) { setShape(Math.min(1.9, Math.max(0.8, v.videoWidth / v.videoHeight))); setState("ready"); } else failed(); };
  // Nothing is read while it's off screen. On screen, only its start: the frame to show, how long it is and its shape.
  useEffect(() => {
    const v = el.current;
    if (!v) return;
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { v.preload = "metadata"; near.disconnect(); } }, { rootMargin: "200px" });
    near.observe(v);
    return () => near.disconnect();
  }, [src]);
  // It may have loaded, or failed, before React was listening.
  const seen = (v: HTMLVideoElement | null) => { el.current = v; if (!v || state !== "loading") return; if (v.error) failed(); else if (v.readyState >= 2) loaded(v); };
  const toggle = () => { const v = el.current; if (v) { if (v.paused) void v.play().catch(() => {}); else v.pause(); } };
  const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, why = WHY[state], name = alt || "Video of the work";
  const video = <video ref={seen} className="wv" src={start} poster={poster} muted={!live || quiet} loop={!live} playsInline preload="none" tabIndex={-1} aria-label={live || alt ? name : undefined} onLoadedData={(e) => loaded(e.currentTarget)} onError={failed}
    onPlay={() => setOn(true)} onPause={() => setOn(false)} onTimeUpdate={live ? (e) => setAt(e.currentTarget.currentTime) : undefined} onClick={live ? toggle : undefined} />;
  if (!live) return (
    <span className="wv-box" data-state={state} onPointerEnter={(e) => { if (e.pointerType === "mouse" && state === "ready" && !calm()) void el.current?.play().catch(() => {}); }} onPointerLeave={() => el.current?.pause()}>
      {state !== "ready" && under}{!why && video}
      {state === "lost" ? null : why ? <span className="wv-why glass-over">{why}</span> : <span className="wv-play glass-over" aria-hidden="true"><Play /></span>}
    </span>
  );
  return (
    <div ref={box} className="wv-box" data-live="" data-frame={frame || undefined} data-sound={sound ? "" : undefined} style={frame && !sound ? { aspectRatio: shape } : undefined} data-state={state} data-on={on || undefined}>
      {!why && video}{sound && state === "ready" && <p className="wv-name"><b>{sound}</b><span>Recording</span></p>}
      {why && <p className="wv-why glass-over" role="status">{why}</p>}
      {state === "loading" && <p className="wv-wait" role="status">{sound ? "Loading the recording" : "Loading the video"}</p>}
      {state === "ready" && <div className="wv-bar glass-over">
        <button type="button" onClick={toggle} aria-label={on ? "Pause" : "Play"}>{on ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}</button>
        <input type="range" min={0} max={long || 1} step={0.05} value={Math.min(at, long || 1)} aria-label="Place in the video" aria-valuetext={`${clock(at)} of ${clock(long)}`} style={{ "--p": `${long ? (at / long) * 100 : 0}%` } as React.CSSProperties} onChange={(e) => { const t = Number(e.target.value); setAt(t); if (el.current) el.current.currentTime = t; }} />
        <span>{clock(at)} / {clock(long)}</span>
        <button type="button" onClick={() => setQuiet(!quiet)} aria-label={quiet ? "Turn sound on" : "Turn sound off"}>{quiet ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}</button>
        {!sound && <button type="button" aria-label="Full screen" onClick={() => { const v = el.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null; if (document.fullscreenElement) void document.exitFullscreen(); else if (box.current?.requestFullscreen) void box.current.requestFullscreen().catch(() => {}); else v?.webkitEnterFullscreen?.(); }}><Maximize aria-hidden="true" /></button>}
      </div>}
    </div>
  );
}
