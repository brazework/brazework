import type { Metadata } from "next";
import { AudiencePage } from "@/components/landing/audience-page";
import { PROFESSIONALS } from "@/components/landing/audiences";

// /for/professionals: Brazework for professionals (components/landing/audience-page.tsx). Static.
export const metadata: Metadata = { title: "For professionals", description: "Keep signed proof of what you shipped at work for reviews, promotions and your next job. Free to start." };

export default function Page() {
  return <AudiencePage a={PROFESSIONALS} />;
}
