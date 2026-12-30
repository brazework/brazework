"use client";
import { useEffect } from "react";
import { goalFrom } from "@/lib/goals";
import { goalFromCookie, readGoalCookie, rememberGoal } from "@/lib/way";

// /signup?goal=internship: keep it in this browser until About you saves it (lib/way.ts), and for the goal card
// (components/app/goal-card.tsx). What it's in, if they said so a moment ago, stays. Nothing is sent anywhere.
export function RememberGoal({ goal }: { goal: string }) {
  useEffect(() => {
    const g = goalFrom(goal, "");
    if (g && goalFromCookie(readGoalCookie())?.kind !== g.kind) rememberGoal(g);
    try { localStorage.setItem("brazework-goal", goal); } catch {}
  }, [goal]);
  return null;
}
