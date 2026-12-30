import { BriefcaseBusiness, Globe, PenLine, ScrollText } from "lucide-react";
import { JOBS, type Job, type JobId } from "@/lib/torch-jobs";

// Give Torch a job (lib/torch-jobs.ts): the four things it runs from start to finish, on a new chat.
const ICON: Record<JobId, typeof PenLine> = { openings: BriefcaseBusiness, research: Globe, signed: PenLine, resume: ScrollText };

export function TorchJobs({ busy, onJob }: { busy: boolean; onJob: (job: Job) => void }) {
  return (
    <section aria-labelledby="torch-jobs" className="mt-10">
      <h2 id="torch-jobs" className="text-[17px] font-semibold tracking-[-0.015em]">Give Torch a job</h2>
      <p className="mt-0.5 text-[14px] text-muted">It works through the steps and stops for your yes.</p>
      <ul className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
        {JOBS.map((j) => {
          const Icon = ICON[j.id];
          return (
            <li key={j.id} className="flex">
              <button type="button" disabled={busy} onClick={() => onJob(j)} className="side-record group flex w-full items-start gap-3 rounded-[16px] p-4 text-left transition duration-200 disabled:opacity-50">
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[var(--brand-soft)] text-[var(--brand)]"><Icon className="size-[18px]" aria-hidden="true" /></span>
                <span><span className="block text-[15.5px] font-semibold tracking-[-0.01em] text-text group-hover:underline group-hover:underline-offset-4">{j.title}</span><span className="mt-1 block text-[13.5px] leading-relaxed text-muted">{j.does}</span></span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
