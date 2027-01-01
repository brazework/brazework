"use client";
import Link from "next/link";
import { Suspense, useEffect, useSyncExternalStore } from "react";
import { AuthWords, AuthWordsFor } from "@/components/auth/auth-words";
import { Flame } from "@/components/light/flame";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";
import { cleanBuild } from "@/lib/front-door";
import { goalTitle } from "@/lib/goals";
import { way, type Way } from "@/lib/way";

// Log in, sign up and the first steps, on one stage: Torch's fire on the site's black, as on the landing page, with the promise
// under it and the form beside it. The fire grows with each step (`wake`). On a phone it's a short band above the form. The
// logo doesn't prefetch the homepage (y-oauth.cjs waits for the
// network to go quiet).

/** A step says where the scene is. It's cleared when the step goes. */
export function useWay(w: Way | null) {
  const key = JSON.stringify(w);
  useEffect(() => { way.set(JSON.parse(key) as Way | null); }, [key]);
  useEffect(() => () => way.set(null), []);
}

export function WayPanel() {
  const at = useSyncExternalStore(way.on, way.get, () => null);
  const goal = at?.goal ? goalTitle(at.goal) : "";
  return (
    <div className="way-panel relative isolate overflow-hidden rounded-b-[28px] text-[#f5f5f7] lg:sticky lg:top-3 lg:h-[calc(100dvh-1.5rem)] lg:min-h-[620px] lg:rounded-[28px]">
      <Flame dark size={300 + Math.round((at?.wake ?? 0) * 5) * 24} className="way-fire" />
      <div className="flex min-h-[12.5rem] flex-col justify-between gap-8 px-6 pt-6 pb-7 lg:h-full lg:px-12 lg:pt-11 lg:pb-12">
        <div className="flex items-center justify-between"><Link href="/" prefetch={false} aria-label="Brazework home"><Logo /></Link><ThemeToggle className="text-[#d5d7dd] hover:bg-white/10 hover:text-[#f5f5f7] lg:hidden" /></div>
        <div>
        {at?.build ? <Preview {...at.build} goal={goal} /> : goal ? (
          <div key={goal} className="auth-words max-w-[15rem] sm:max-w-[24rem] lg:max-w-[30rem]">
            <p className="text-[max(13px,0.875rem)] text-[#b3b5bd] lg:text-[0.9375rem]">You&apos;re working toward</p>
            <p className="mt-1 text-[1.5rem] leading-[1.1] font-[380] tracking-[-0.035em] text-balance first-letter:uppercase lg:mt-2 lg:text-[2.75rem] lg:leading-[1.04]">{goal}</p>
          </div>
        ) : at?.say ? <AuthWords way={at.say} /> : <Suspense fallback={<AuthWords />}><AuthWordsFor /></Suspense>}
        </div>
      </div>
    </div>
  );
}

// The first result, as it's typed.
function Preview({ text, hasProof, goal }: { text: string; hasProof: boolean; goal: string }) {
  return (
    <aside aria-label="Record preview" className="max-w-[16rem] sm:max-w-[26rem] lg:max-w-[30rem]">
      <p className="text-[max(13px,0.875rem)] text-[#b3b5bd] lg:text-[0.9375rem]">{goal ? `Toward ${goal}` : "The first result on your record"}</p>
      <p className="mt-1.5 line-clamp-2 text-[1.25rem] leading-[1.15] font-[420] tracking-[-0.03em] break-words lg:mt-2 lg:line-clamp-4 lg:text-[2.25rem] lg:leading-[1.08]">{cleanBuild(text) || "Your first result goes here"}</p>
      <p className="mt-2 text-[max(12px,0.8438rem)] text-[#d5d7dd] lg:mt-3 lg:text-[0.9375rem]">{hasProof ? "Proof attached, not signed yet" : "Unsaved draft"}</p>
    </aside>
  );
}

/** The stage: the panel, and the step beside it. */
export function WayIn({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="app-backdrop relative isolate grid min-h-dvh grid-cols-1 grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:grid-rows-1">
      <div className="lg:p-3"><WayPanel /></div>
      <ThemeToggle className="absolute top-5 right-5 z-10 hidden lg:grid" />
      <main className="flex min-w-0 flex-col lg:items-center lg:justify-center">
        <div className={`w-full self-center px-6 pt-9 pb-16 lg:py-16 ${wide ? "max-w-[40rem]" : "max-w-md"}`}>{children}</div>
      </main>
    </div>
  );
}
