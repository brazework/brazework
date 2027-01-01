"use client";
import Image from "next/image";
import { WorkVideo } from "@/components/work/work-video";
import { LinkPeek, Peek } from "@/components/work/peek";
import { ModelViewer } from "@/components/projects/model-viewer";
import type { Look } from "./look";

/** The work itself, across the whole card: a photo, a video, or a 3D part you can turn right there. */
export function Stage({ look, alt }: { look: Look; alt: string }) {
  return (
    <div className="pc-stage" data-kind={look.kind}>
      {look.kind === "image" ? <Image src={look.src} alt={alt} fill unoptimized sizes="(min-width: 40rem) 40rem, 100vw" />
        : look.kind === "video" ? <WorkVideo src={look.src} alt={alt} live />
        : look.kind === "file" ? <Peek name={look.name} src={look.src} live />
        : look.kind === "link" ? <LinkPeek name={look.name} url={look.url ?? ""} pic={look.src} live />
        : <ModelViewer url={look.src} name={look.name} className="size-full" />}
    </div>
  );
}
