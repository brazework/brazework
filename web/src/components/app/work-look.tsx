"use client";
import Image from "next/image";
import { useState } from "react";
import { WorkVideo } from "@/components/work/work-video";
import { LinkPeek, Peek } from "@/components/work/peek";
import { ModelViewer } from "@/components/projects/model-viewer";
import type { Look } from "@/app/(app)/feed/look";

/** Still pictures of 3D parts, drawn once each: a page of live models would be more than a browser can hold. */
const stills = new Map<string, string>();

/** What a project looks like, filling the box it's in: a photo, a video, or its 3D part (`live`: one that turns). */
export function WorkLook({ look, alt, live = false, wide = false, under, onLost }: { onLost?: () => void; look: Look; alt: string; live?: boolean; wide?: boolean; /** Shown until a video's first frame is there. */ under?: React.ReactNode }) {
  const [still, setStill] = useState(() => stills.get(look.src));
  if (look.kind === "image") return <Image src={look.src} alt={alt} fill unoptimized sizes={wide ? "100vw" : "(min-width: 60rem) 45rem, 100vw"} className={live ? "object-contain" : "object-cover"} />;
  if (look.kind === "video") return <WorkVideo src={look.src} alt={alt} live={live} under={under} onLost={onLost} />;
  if (look.kind === "file") return <Peek name={look.name} src={look.src} live={live} />;
  if (look.kind === "link") return <LinkPeek name={look.name} url={look.url ?? ""} pic={look.src} live={live} />;
  if (!live && still) return <Image src={still} alt={alt} fill unoptimized className="object-contain" />;
  return <ModelViewer url={look.src} name={look.name} className="size-full" onShot={live ? undefined : (s) => { stills.set(look.src, s); setStill(s); }} />;
}
