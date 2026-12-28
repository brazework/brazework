"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { readWayIn, type WayIn } from "@/lib/signup-path";

// The promise beside the sign-in forms. It follows who is signing up: a company (?as=hiring) or a person.
const SAY = {
  person: { k: "The record of what you build", h: "Your work, signed by the people who saw it.", p: "Log what you finished, with the proof. A professor, a client, a coworker or your club signs it, and it goes with you wherever you go next." },
  hiring: { k: "For companies", h: "Know what to ask.", p: "Your candidate tells Torch about something they built. Your engineer gets one page with the two questions to ask." },
};

export function AuthWords({ small, way }: { small?: boolean; way?: keyof typeof SAY }) {
  const s = SAY[way ?? "person"];
  if (small) return <p className="auth-words relative mt-7 max-w-[20rem] text-[1.75rem] leading-[1.08] font-[380] tracking-[-0.035em] text-balance text-[#fff8f1]">{s.h}</p>;
  return (
    <div className="auth-words relative max-w-[30rem]">
      <p className="text-[13px] font-medium text-[#f3c9a8]">{s.k}</p>
      <p className="mt-2 text-[2.75rem] leading-[1.04] font-[380] tracking-[-0.04em] text-balance text-[#fff8f1] xl:text-[3.25rem]">{s.h}</p>
      <p className="mt-4 max-w-[27rem] text-[15px] leading-relaxed text-[#e8c3a6]">{s.p}</p>
    </div>
  );
}

const noSubscribe = () => () => {};

// The confirmation step has no ?as= in its address, so there the way in comes from its cookie.
export function AuthWordsFor({ small }: { small?: boolean }) {
  const chosen = useSyncExternalStore(noSubscribe, readWayIn, () => "person" as WayIn);
  const verifying = usePathname() === "/verify";
  const asked = useSearchParams().get("as") === "hiring" ? "hiring" : "person";
  return <AuthWords small={small} way={verifying ? chosen : asked} />;
}
