"use client";
import Link from "next/link";
import { useState } from "react";
import { TALKS } from "@/components/front/talks";

// Companies on the homepage (who it's for, quiet.tsx): someone's work, and the question to ask about it. Press
// for another. The words are /companies' own examples (front/talks.ts), so the two pages can't disagree.
export function Hiring() {
  const [at, setAt] = useState(1);
  const t = TALKS[at];
  return (
    <div className="bw-hire">
      <div className="bw-hire-in">
        <h3 className="bw-h2">Hiring?</h3>
        <p className="mt-4 max-w-[26rem] text-[17px] leading-relaxed text-[var(--bw-muted)]">Send candidates one link. Torch asks about something they built, and your engineer gets one page with the two questions to ask next.</p>
        <p className="mt-7"><Link href="/companies" className="bw-btn">Know what to ask every candidate</Link></p>
      </div>
      <div className="bw-hire-ask">
        <div aria-live="polite">
          <p className="bw-hire-t">They built</p>
          <p className="mt-1 text-[1.25rem] leading-snug tracking-[-0.02em]">{t.work}</p>
          <p className="bw-hire-t mt-6">You ask</p>
          <p key={t.id} className="bw-hire-q">{t.ask}</p>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-6">
          <button type="button" onClick={() => setAt((at + 1) % TALKS.length)} className="bw-btn bw-btn-sm">Show another</button>
          <span className="text-[14.5px] text-[var(--bw-muted)]">Example work</span>
        </div>
      </div>
    </div>
  );
}
