"use client";
import { Box, ImagePlus } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui";

// The place in the feed where your first post goes, drawn as the post it will be. It opens the box at the top; dropping
// a photo or a 3D part on it puts it there. Nothing in it pretends to be someone's work.
export function FirstPost({ first, last, avatar, alone }: { first: string; last: string; avatar: string | null; /** Nobody else has posted yet. */ alone: boolean }) {
  const [over, setOver] = useState(false);
  const open = (files?: FileList) => window.dispatchEvent(new CustomEvent("forge:compose", { detail: files ? { files: [...files] } : { pick: true } }));
  return (
    <section className="pc fp feed-sheet" aria-label="Your first post" data-over={over || undefined}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); open(e.dataTransfer.files); }}>
      <div className="pc-top"><Avatar first={first} last={last} size={44} src={avatar} /><div className="min-w-0"><p className="pc-who">{`${first} ${last}`.trim()}</p><p className="pc-meta">Your first post goes here</p></div></div>
      <button type="button" className="fp-drop" onClick={() => open()}>
        <span aria-hidden="true"><ImagePlus /><Box /></span>
        <b>{over ? "Let go" : alone ? "Be the first to show something" : "Show something you made"}</b>
        <span>A photo, a video or a 3D part. A fix counts. So does a first try that broke.</span>
      </button>
      <p className="fp-sign">Build, sign, show, get asked. Someone who saw it can put their name on it.</p>
    </section>
  );
}
