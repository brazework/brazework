"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { NOT_YET, introductionsOn } from "@/lib/introductions";
import { readWayIn, type WayIn } from "@/lib/signup-path";

// The promise beside the sign-in forms. It follows who is signing up: a company (?as=hiring) or a person.
const SAY = {
  person: { h: "Build real work. Get it verified. Get the opportunities it earns.", p: "Show something you made. Brazework shows what’s backed up and what isn’t, and Torch, our AI agent, finds where it can take you." },
  goal: { h: "Start with where you want to go.", p: "Torch helps you show it with work someone signed, and tells you what to build next." },
  hiring: { h: "Tell us what you need. Meet three people who’ve built something like it.", p: "Every piece of work shows what backs it up. Meeting people is free. You pay when you hire." },
};

export function AuthWords({ way }: { way?: keyof typeof SAY }) {
  const s = SAY[way ?? "person"];
  return (
    <div key={s.h} className="auth-words relative max-w-[15.5rem] sm:max-w-[24rem] lg:max-w-[30rem]">
      <p className="text-[1.5rem] leading-[1.1] font-[380] tracking-[-0.035em] text-balance lg:text-[2.75rem] lg:leading-[1.04] xl:text-[3.25rem]">{s.h}</p>
      <p className="mt-4 hidden max-w-[27rem] text-[1rem] leading-relaxed text-[#b9bbc3] lg:block">{s.p}</p>
      {way === "hiring" && !introductionsOn() && <p className="mt-2 max-w-[27rem] text-[0.875rem] leading-snug font-medium lg:mt-4 lg:text-[1rem]">{NOT_YET.companies}</p>}
    </div>
  );
}

const noSubscribe = () => () => {};

// The confirmation step has no ?as= in its address, so there the way in comes from its cookie.
export function AuthWordsFor() {
  const chosen = useSyncExternalStore(noSubscribe, readWayIn, () => "person" as WayIn);
  const verifying = usePathname() === "/verify";
  const asked = useSearchParams().get("as") === "hiring" ? "hiring" : "person";
  return <AuthWords way={verifying ? chosen : asked} />;
}
