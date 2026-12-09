import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { WorkCheckReportView } from "@/components/check/report";
import { BwSite } from "@/components/home/site";
import { SAMPLE_REPORT } from "@/lib/work-check-sample";

export const metadata: Metadata = {
  title: "Sample work check report",
  description: "What a hiring team reads after an applicant shows their work: a clear result, three plain reasons, and the evidence under it. A made-up applicant.",
};

// /companies/sample (Linear BRA-130): the sample report on its own page, to send after a sales call or
// open on a screen share. A made-up applicant (lib/work-check-sample.ts), labeled as a sample.
export default function SampleReportPage() {
  return (
    <BwSite>
      <main className="mx-auto max-w-2xl px-5 pt-32 pb-24 sm:px-6">
        <Link href="/companies" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"><ArrowLeft className="size-4" aria-hidden="true" />Brazework for hiring teams</Link>
        <h1 className="mt-4 text-[clamp(2rem,5vw,2.75rem)] leading-[1.05] font-semibold tracking-[-0.03em]">A sample report</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">This is what your team reads after an applicant shows their work. The applicant, project and people are made up; the layout is the real one.</p>
        <div className="mt-8"><WorkCheckReportView report={SAMPLE_REPORT} sample /></div>
        <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
          <Link href="/book?kind=talent" className="bw-btn">Run a pilot on one role <ArrowRight className="size-4" aria-hidden="true" /></Link>
          <Link href="/companies#how" className="bw-btn bw-btn-ghost">How it works</Link>
        </div>
      </main>
    </BwSite>
  );
}
