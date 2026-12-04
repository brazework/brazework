import { ArrowUpRight, BadgeCheck, GraduationCap, PenLine, Send, UserRound } from "lucide-react";
import Link from "next/link";
import { RecordCurve, type CurveWeek } from "@/components/app/record-curve";
import { Seal } from "@/components/app/verified-seal";
import { groupByDay, type Activity } from "@/lib/activity-days";
import { cn } from "@/lib/forge";

// A student's school portal (BRA-79), laid out like a bank's home: the record as a balance with its
// line, the few things you do from here as buttons under it, each class and club as an account with
// its own total, and the activity underneath, newest first and grouped by day. Every figure comes
// from the student's own milestones (school/page.tsx); nothing here is sample data.

export type Account = { key: string; label: string; kind: "Class" | "Club" | "On your own"; signed: number; waiting: number; href?: string };

export function StudentHome({ weeks, total, waiting, accounts, activity, askHref, now }: {
  weeks: CurveWeek[]; total: number; waiting: number; accounts: Account[]; activity: Activity[]; askHref?: string; now: number;
}) {
  return (
    <div className="flex flex-col gap-8">
      <RecordCurve ghost weeks={weeks} total={total} waiting={waiting}
        actions={
          <>
            <Link href="/feed#composer" className="btn-ink inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium"><PenLine className="size-4" aria-hidden="true" /> Log work</Link>
            {askHref && <Link href={askHref} className={pillCls}><Send className="size-4" aria-hidden="true" /> Ask for a signature</Link>}
            <Link href="/profile#proof" className={pillCls}><UserRound className="size-4" aria-hidden="true" /> Your record</Link>
          </>
        } />

      {accounts.length > 0 && (
        <section aria-labelledby="accounts-h">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="accounts-h" className="text-[15px] font-medium tracking-[-0.01em]">Where it was signed</h2>
            <span className="text-[12.5px] text-muted">Each class and club keeps its own count</span>
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {accounts.map((a, i) => (
              <li key={a.key} className="rise-card" style={{ "--i": i } as React.CSSProperties}>
                <AccountCard a={a} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {activity.length > 0 && (
        <section aria-labelledby="activity-h">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="activity-h" className="text-[15px] font-medium tracking-[-0.01em]">Activity</h2>
            <Link href="/profile#proof" className="text-[12.5px] text-muted hover:text-text">See everything</Link>
          </div>
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            {groupByDay(activity, now).map(([day, rows]) => (
              <div key={day}>
                <p className="border-b border-line bg-surface-2/50 px-5 py-1.5 text-[11.5px] font-medium text-muted">{day}</p>
                <ul>
                  {rows.map((r) => (
                    <li key={r.id} className="border-b border-line last:border-b-0">
                      <Link href={r.href} className="group grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 transition-colors hover:bg-hover/60">
                        <StatusMark status={r.status} />
                        <span className="min-w-0">
                          <span className="block truncate text-[14.5px] text-text">{r.title}</span>
                          <span className="block truncate text-[12.5px] text-muted">{r.where}</span>
                        </span>
                        <span className="flex items-center gap-3">
                          <StatusPill status={r.status} />
                          <ArrowUpRight className="size-3.5 text-faint opacity-0 transition group-hover:opacity-100 max-sm:hidden" aria-hidden="true" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

const pillCls = "inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-sm font-medium text-text transition hover:border-line-strong hover:bg-hover/60";

// A class or club as an account: what kind, its name, its signed total, and what waits in it.
function AccountCard({ a }: { a: Account }) {
  const Icon = a.kind === "Class" ? GraduationCap : a.kind === "Club" ? BadgeCheck : UserRound;
  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-[12px] text-muted"><Icon className="size-3.5" aria-hidden="true" /> {a.kind}</span>
        {a.href && <ArrowUpRight className="size-3.5 text-faint transition group-hover:text-text" aria-hidden="true" />}
      </div>
      <p className="mt-3 truncate text-[14.5px] font-medium text-text">{a.label}</p>
      <p className="mt-4 flex items-baseline gap-2">
        <span className="text-[2rem] leading-none font-[340] tracking-[-0.04em] tabular-nums">{a.signed}</span>
        <span className="text-[12.5px] text-muted">signed</span>
        {a.waiting > 0 && <span className="ml-auto rounded-full bg-[color-mix(in_oklab,var(--wait)_14%,transparent)] px-2 py-0.5 text-[11.5px] font-medium text-wait">{a.waiting} waiting</span>}
      </p>
    </>
  );
  const cls = "group block h-full rounded-2xl border border-line bg-surface p-5 transition-[border-color,box-shadow] hover:border-line-strong";
  return a.href ? <Link href={a.href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

function StatusMark({ status }: { status: string }) {
  if (status === "verified") return <Seal size={20} />;
  if (status === "pending" || status === "disputed") return <span aria-hidden="true" className="size-5 rounded-full border-2 border-dashed border-wait" />;
  return <span aria-hidden="true" className="size-5 rounded-full border border-line bg-surface-2" />;
}

const STATUS: Record<string, { label: string; cls: string }> = {
  verified: { label: "Signed", cls: "text-ok bg-[color-mix(in_oklab,var(--ok)_12%,transparent)]" },
  pending: { label: "Waiting", cls: "text-wait bg-[color-mix(in_oklab,var(--wait)_14%,transparent)]" },
  disputed: { label: "Under review", cls: "text-wait bg-[color-mix(in_oklab,var(--wait)_14%,transparent)]" },
};

function StatusPill({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status === "rejected" ? "Declined" : status === "revoked" ? "Revoked" : "Logged", cls: "text-muted bg-surface-2" };
  return <span className={cn("rounded-full px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap", s.cls)}>{s.label}</span>;
}
