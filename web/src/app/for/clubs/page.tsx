import type { Metadata } from "next";
import { AudiencePage } from "@/components/landing/audience-page";
import { CLUBS } from "@/components/landing/audiences";

// /for/clubs: Brazework for clubs (components/landing/audience-page.tsx). Static.
export const metadata: Metadata = { title: "For clubs", description: "Organize your club and sign members’ contributions so they can keep proof of what they built. Free for clubs and members." };

export default function Page() {
  return <AudiencePage a={CLUBS} />;
}
