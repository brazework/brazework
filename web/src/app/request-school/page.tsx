import type { Metadata } from "next";
import { Suspense } from "react";
import { BwSite } from "@/components/home/site";
import { RequestSchoolForm } from "./form";

export const metadata: Metadata = { title: "Request your school", description: "Ask Brazework to recognize your school's email." };

// For students whose school email isn't recognized yet (no .edu or .ac.uk domain).
export default function RequestSchoolPage({ searchParams }: PageProps<"/request-school">) {
  return (
    <BwSite>
    <main>
      <div className="mx-auto max-w-md px-5 pt-36 pb-20">
        <h1 className="bw-display text-[clamp(2.2rem,6vw,3rem)]">Request your school</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">Students sign up with their school email, so clubs and companies know they&apos;re real. If your school&apos;s email isn&apos;t recognized yet, tell us and we&apos;ll add it.</p>
        <div className="mt-8">
          {/* No empty form while the email's domain is read from the link: it would flash, then refill. */}
          <Suspense fallback={<div className="h-72 shimmer rounded-3xl" aria-busy="true" />}>
            <WithDomain searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </main>
    </BwSite>
  );
}

async function WithDomain({ searchParams }: { searchParams: PageProps<"/request-school">["searchParams"] }) {
  const sp = await searchParams;
  const email = typeof sp.email === "string" ? sp.email : "";
  return <RequestSchoolForm domain={email.includes("@") ? email.split("@")[1].toLowerCase().slice(0, 120) : ""} />;
}
