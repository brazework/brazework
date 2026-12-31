import type { Metadata } from "next";
import { AudiencePage } from "@/components/landing/audience-page";
import { STUDENTS } from "@/components/landing/audiences";

// /for/students: Brazework for students (components/landing/audience-page.tsx). Static.
export const metadata: Metadata = { title: "For students", description: "Keep signed class projects, research and club work in a record you can share after graduation. Free for students." };

export default function Page() {
  return <AudiencePage a={STUDENTS} />;
}
