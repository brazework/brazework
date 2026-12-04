import Link from "next/link";
import { ForgeMoment } from "@/components/auth/forge-moment";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";

// Log in, sign up, forgot, reset and verify, under the forge (BRA-94), so the way in reads like the
// app: a dark band lit from below, sparks rising off it and the weld seam along its foot (globals.css
// .forge-band, .forge-calm), the promise in large light type, and the product itself (your record's
// line rising, a result just signed: components/auth/forge-moment.tsx). The band is dark in both
// themes. On a phone it becomes a short band over the form. The form keeps the calm paper side.
// The logo links home without prefetching it: someone signing in rarely goes back to the landing page,
// and its prefetch kept the network busy for seconds after a sign-in returned (y-oauth.cjs).

const SPARKS = [[8, 14, 6.4, 0.3], [21, -10, 7.2, 2.6], [36, 12, 5.8, 1.2], [52, -16, 6.8, 3.8], [64, 10, 6, 0.8], [77, -12, 7.4, 2.1], [90, 8, 6.2, 4.4]];

function Sparks({ only }: { only?: number }) {
  return SPARKS.slice(0, only).map(([x, dx, d, delay], i) => (
    <span key={i} aria-hidden="true" className="forge-spark" style={{ left: `${x}%`, "--dx": `${dx}px`, animationDuration: `${d}s`, animationDelay: `${delay}s` } as React.CSSProperties} />
  ));
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate grid min-h-dvh grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <aside className="relative hidden p-3 lg:block">
        <div className="auth-forge forge-band sticky top-3 isolate flex h-[calc(100dvh-1.5rem)] min-h-[640px] flex-col justify-between gap-10 overflow-hidden rounded-[28px] px-12 pt-11 pb-14">
          <div aria-hidden="true" className="forge-heat" />
          <Sparks />
          <Link href="/" prefetch={false} aria-label="Brazework home" className="relative self-start text-[#fff8f1]"><Logo /></Link>
          {/* The product, as it looks in the app. */}
          <div aria-hidden="true" className="relative"><ForgeMoment /></div>
          <div className="auth-words relative max-w-[30rem]">
            <p className="text-[13px] font-medium text-[#f3c9a8]">The record of what you build</p>
            <p className="mt-2 text-[2.75rem] leading-[1.04] font-[380] tracking-[-0.04em] text-balance text-[#fff8f1] xl:text-[3.25rem]">Your work, signed by the people who saw it.</p>
            <p className="mt-4 max-w-[27rem] text-[15px] leading-relaxed text-[#e8c3a6]">Log what you finished, with the proof. A professor, a client, a coworker or your club signs it, and it goes with you wherever you go next. Your AI can write it up for you, and nothing is saved until you say yes.</p>
          </div>
        </div>
      </aside>
      <ThemeToggle className="absolute top-5 right-5 z-10 text-[#f3c9a8] hover:bg-white/10 hover:text-[#fff8f1] lg:text-muted lg:hover:bg-hover lg:hover:text-text" />
      <main className="flex flex-col lg:items-center lg:justify-center">
        {/* A phone's band: the logo and the promise, lit from below, the seam along its foot. */}
        <div className="auth-forge forge-band forge-calm relative isolate overflow-hidden rounded-b-[28px] px-6 pt-6 pb-8 lg:hidden">
          <div aria-hidden="true" className="forge-heat" />
          <Sparks only={5} />
          <Link href="/" prefetch={false} aria-label="Brazework home" className="relative inline-block text-[#fff8f1]"><Logo /></Link>
          <p className="auth-words relative mt-7 max-w-[20rem] text-[1.75rem] leading-[1.08] font-[380] tracking-[-0.035em] text-balance text-[#fff8f1]">Your work, signed by the people who saw it.</p>
        </div>
        <div className="w-full max-w-md self-center px-6 pt-9 pb-16 lg:py-16">
          {children}
        </div>
      </main>
    </div>
  );
}
