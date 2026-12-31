"use client";
import Image from "next/image";
import type { Pic } from "@/lib/pictures";
import "./work-photo.css";

/** A photo of the work with what its owner pointed out on it, and a caption on glass. With no photo it says so plainly. */
export function WorkPhoto({ pic, children, empty = "No photo of this one" }: { pic?: Pic; children?: React.ReactNode; empty?: string }) {
  return (
    <figure className="wp" data-none={!pic || undefined}>
      {pic ? <Image key={pic.src} src={pic.src} alt={pic.alt} fill unoptimized sizes="(min-width: 60rem) 40vw, 100vw" /> : <p>{empty}</p>}
      {pic?.notes.slice(0, 3).map((n) => <span key={`${n.x}${n.y}`} className="wp-pin" style={{ left: `${n.x * 100}%`, top: `${n.y * 100}%` }} data-left={n.x > 0.6 || undefined}><i aria-hidden="true" /><b className="glass-over">{n.t}</b></span>)}
      {children && <figcaption className="glass-over">{children}</figcaption>}
    </figure>
  );
}
