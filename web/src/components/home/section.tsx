import { cn } from "@/lib/forge";

// One section of a marketing page, in the homepage's manner: paper or its second shade, a light heading and
// a sentence, centred over what it shows.
export function Section({ id, hid, tone, title, lead, children }: { id?: string; hid: string; tone?: "two" | "warm"; title: React.ReactNode; lead?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={hid} className={cn("bw-paper py-20 md:py-28", tone === "two" && "bw-paper-2", tone === "warm" && "pg-warm")}>
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
        <div className="mx-auto max-w-[44rem] text-center">
          <h2 id={hid} className="bw-h2">{title}</h2>
          {lead && <p className="mx-auto mt-4 max-w-[38rem] text-[1.0625rem] leading-relaxed text-pretty text-[var(--bw-muted)]">{lead}</p>}
        </div>
        <div className="mt-10 md:mt-14">{children}</div>
      </div>
    </section>
  );
}
