"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useSyncExternalStore } from "react";
import { ForgeBrain } from "@/components/app/forge-brain";
import { AuthWords, AuthWordsFor } from "@/components/auth/auth-words";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";
import { cleanBuild } from "@/lib/front-door";
import { goalTitle } from "@/lib/goals";
import { way, type Way } from "@/lib/way";

// Log in, sign up and the first steps, on one stage: a dark panel with your record's brain in it, and the form
// beside it. The brain is asleep when you arrive and wakes a little with every step you finish, so the way in is one
// scene, not five forms. Awake at log-in, with green lights: the results people signed. On a phone the panel is a
// short band above the form. The logo doesn't prefetch the homepage (y-oauth.cjs waits for the network to go quiet).

/** A step says where the scene is. It's cleared when the step goes. */
export function useWay(w: Way | null) {
  const key = JSON.stringify(w);
  useEffect(() => { way.set(JSON.parse(key) as Way | null); }, [key]);
  useEffect(() => () => way.set(null), []);
}

export function WayPanel() {
  const at = useSyncExternalStore(way.on, way.get, () => null), path = usePathname();
  const inside = path.startsWith("/onboarding"), back = !inside && path !== "/signup" && path !== "/verify";
  const goal = at?.goal ? goalTitle(at.goal) : "";
  return (
    <div className="way-panel relative isolate overflow-hidden rounded-b-[28px] text-[#fff8f1] lg:sticky lg:top-3 lg:h-[calc(100dvh-1.5rem)] lg:min-h-[620px] lg:rounded-[28px]">
      <ForgeBrain night from={0} wake={at?.wake ?? (back ? 1 : inside ? 0.4 : 0.22)} lit={back ? 9 : 0} sway={0.8}
        className="absolute -top-3 right-[-30%] -z-10 h-[125%] w-[84%] sm:right-[-6%] sm:w-[60%] lg:inset-x-[2%] lg:top-[7%] lg:right-auto lg:h-[60%] lg:w-[96%] lg:[mask-image:linear-gradient(to_bottom,#000_72%,transparent)]" />
      {/* On a phone the words sit over it, so it's dimmer behind them. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#0d0a09_30%,rgb(13_10_9/0.86)_52%,rgb(13_10_9/0.1)_82%)] lg:hidden" />
      <div className="flex min-h-[12.5rem] flex-col justify-between gap-8 px-6 pt-6 pb-7 lg:h-full lg:px-12 lg:pt-11 lg:pb-12">
        <div className="flex items-center justify-between"><Link href="/" prefetch={false} aria-label="Brazework home"><Logo /></Link><ThemeToggle className="text-[#e9d5c6] hover:bg-white/10 hover:text-[#fff8f1] lg:hidden" /></div>
        {at?.build ? <Preview {...at.build} goal={goal} /> : goal ? (
          <div key={goal} className="auth-words max-w-[15rem] sm:max-w-[24rem] lg:max-w-[30rem]">
            <p className="text-[14px] text-[#d9bfae] lg:text-[15px]">You&apos;re working toward</p>
            <p className="mt-1 text-[1.5rem] leading-[1.1] font-[380] tracking-[-0.035em] text-balance first-letter:uppercase lg:mt-2 lg:text-[2.75rem] lg:leading-[1.04]">{goal}</p>
          </div>
        ) : at?.say === "goal" ? <AuthWords way="goal" /> : <Suspense fallback={<AuthWords />}><AuthWordsFor /></Suspense>}
      </div>
    </div>
  );
}

// The first result, as it's typed.
function Preview({ text, hasProof, goal }: { text: string; hasProof: boolean; goal: string }) {
  return (
    <aside aria-label="Record preview" className="max-w-[16rem] sm:max-w-[26rem] lg:max-w-[30rem]">
      <p className="text-[14px] text-[#d9bfae] lg:text-[15px]">{goal ? `Toward ${goal}` : "The first result on your record"}</p>
      <p className="mt-1.5 line-clamp-2 text-[1.25rem] leading-[1.15] font-[420] tracking-[-0.03em] break-words lg:mt-2 lg:line-clamp-4 lg:text-[2.25rem] lg:leading-[1.08]">{cleanBuild(text) || "Your first result goes here"}</p>
      <p className="mt-2 text-[13.5px] text-[#e9d5c6] lg:mt-3 lg:text-[15px]">{hasProof ? "Proof attached, not signed yet" : "Unsaved draft"}</p>
    </aside>
  );
}

/** The stage: the panel, and the step beside it. */
export function WayIn({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="relative isolate grid min-h-dvh grid-cols-1 grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:grid-rows-1">
      <div className="lg:p-3"><WayPanel /></div>
      <ThemeToggle className="absolute top-5 right-5 z-10 hidden lg:grid" />
      <main className="flex min-w-0 flex-col lg:items-center lg:justify-center">
        <div className={`w-full self-center px-6 pt-9 pb-16 lg:py-16 ${wide ? "max-w-[40rem]" : "max-w-md"}`}>{children}</div>
      </main>
    </div>
  );
}
