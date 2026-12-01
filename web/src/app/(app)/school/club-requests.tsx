"use client";
import { Bell, Building2, ExternalLink, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { SchoolLinkDecision } from "@/components/clubs/school-link-decision";
import { cn } from "@/lib/forge";
import { placeItem, setChairsVerify, type CampusState } from "@/lib/campus-admins";
import { placementLevels, type ScopeRow } from "@/lib/school-scope";
import { needsYou, waitedFor } from "@/lib/school-requests";
import { UnitOptions, unitSelectCls } from "./unit-select";

// Clubs waiting for the school to verify them (supabase/campus-admins-b.sql, Linear BRA-7). The campus
// places each request in a college (and a department, if it likes); the dean's office of that college
// then verifies or declines it. Everyone sees only the requests in their own part of the school.
// One dense list, the ones that need you first: each row says who asked, the proof the club gave,
// where it sits, how long it has waited (and whether a reminder has gone out), and what you can do.
export type QueueRow = {
  community_id: string; club: string; school_name: string; requested_at: string; requester_first: string; requester_last: string;
  requester_email: string; unit_id: string | null; unit_name: string | null; can_decide: boolean; can_place: boolean; backers: number;
};

const DAY = 24 * 60 * 60 * 1000;


function Where({ row, rows }: { row: QueueRow; rows: ScopeRow[] }) {
  const levels = placementLevels(rows);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<CampusState | null>(null);
  if (!row.can_place) return null;
  return (
    <span className="flex w-full flex-col gap-1 sm:w-auto">
      <span className="relative">
        <select aria-label={`Where ${row.club} sits`} disabled={pending} defaultValue={row.unit_id ?? "campus"} className={unitSelectCls}
          onChange={(e) => { const to = e.target.value === "campus" ? null : e.target.value; start(async () => setMsg(await placeItem("club", row.community_id, to))); }}>
          {!levels.some((l) => l.id === null) && row.unit_id === null && <option value="campus">Pick a college</option>}
          <UnitOptions levels={levels} rows={rows} campusLabel="Not placed yet" />
        </select>
        {pending && <Loader2 className="absolute top-1/2 right-8 size-3.5 -translate-y-1/2 animate-spin text-muted" aria-label="Saving" />}
      </span>
      {msg && !msg.ok && <span role="alert" className="text-xs text-danger">{msg.message}</span>}
    </span>
  );
}

function Status({ row, campusAdmin }: { row: QueueRow; campusAdmin: boolean }) {
  const [label, tone] = !row.unit_id
    ? [row.can_place ? "Needs a college" : "Waiting for the campus to place it", "wait"]
    : row.can_decide && !campusAdmin ? ["Waiting on you", "you"]
    : [`With ${row.unit_name ?? "the dean's office"}`, "quiet"];
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1.5 truncate rounded-md border px-1.5 text-[12px] leading-5",
      tone === "you" ? "border-text/30 bg-text text-surface" : tone === "wait" ? "border-dashed border-wait text-text-2" : "border-line text-muted")}>
      {tone === "quiet" && <Building2 className="size-3 shrink-0" aria-hidden="true" />}{label}
    </span>
  );
}

export function ClubRequests({ domain, queue, rows, chairsVerify, campusAdmin, evidence = {}, now }: { domain: string; queue: QueueRow[]; rows: ScopeRow[]; chairsVerify: boolean; campusAdmin: boolean; evidence?: Record<string, string>; now: number }) {
  const [chairs, setChairs] = useState(chairsVerify);
  const [saving, start] = useTransition();
  const [msg, setMsg] = useState<CampusState | null>(null);
  const sorted = [...queue].sort((a, b) => Number(needsYou(b)) - Number(needsYou(a)) || a.requested_at.localeCompare(b.requested_at));
  return (
    <div className="flex flex-col gap-4">
      {queue.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface px-4 py-5 text-[13.5px] text-muted shadow-[var(--shadow)]">
          No clubs are waiting on your part of the school. When an officer asks to verify their club, it shows here{campusAdmin ? " for you to place in a college" : ", once the campus places it with you"}.
        </div>
      ) : (
        <ul aria-label="Clubs asking to be verified" className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow)]">
          {sorted.map((r) => {
            const who = `${r.requester_first} ${r.requester_last}`.trim() || r.requester_email;
            const days = Math.floor((now - new Date(r.requested_at).getTime()) / DAY);
            const reminded = days >= 14 ? "Campus admins reminded" : days >= 7 ? (r.unit_id ? "Dean's office reminded" : "Campus admins reminded") : null;
            const proof = evidence[r.community_id];
            return (
              <li key={r.community_id} className={cn("flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-start sm:gap-4", needsYou(r) && "bg-surface")}>
                <span aria-hidden="true" className="hidden size-9 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-[13px] font-semibold text-text-2 sm:grid">{r.club.slice(0, 1).toUpperCase()}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <a href={`/c/${r.community_id}`} className="truncate text-[14px] font-semibold text-text hover:underline">{r.club}</a>
                    <Status row={r} campusAdmin={campusAdmin} />
                  </div>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                    Asked by {who}{r.requester_email && who !== r.requester_email ? <span className="hidden sm:inline"> ({r.requester_email})</span> : null}
                    {" · "}{r.backers === 1 ? "1 officer" : `${r.backers} officers`} with a confirmed @{domain} address
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
                    {proof && <a href={proof} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 font-medium text-text-2 underline-offset-4 hover:text-text hover:underline">Their proof <ExternalLink className="size-3" aria-hidden="true" /></a>}
                    <span suppressHydrationWarning className={cn("inline-flex items-center gap-1.5", days >= 7 ? "text-text-2" : "text-faint")}>
                      <span aria-hidden="true" className="block size-2.5 rounded-full border-[1.5px] border-dashed border-wait" />{waitedFor(r.requested_at, new Date(now))}
                    </span>
                    {reminded && <span suppressHydrationWarning className="inline-flex items-center gap-1 text-faint"><Bell className="size-3" aria-hidden="true" /> {reminded}</span>}
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:items-end">
                  <Where row={r} rows={rows} />
                  {r.can_decide ? <SchoolLinkDecision cid={r.community_id} /> : (
                    <span className="text-[12.5px] text-muted sm:max-w-[15rem] sm:text-right">{r.unit_id ? "Their dean's office decides this one." : "The campus places it in a college first."}</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {campusAdmin && (
        <label className="flex items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-[13.5px] shadow-[var(--shadow)]">
          <input type="checkbox" checked={chairs} disabled={saving} className="mt-0.5 size-4 accent-[var(--text)]"
            onChange={(e) => { const on = e.target.checked; setChairs(on); start(async () => { const r = await setChairsVerify(domain, on); setMsg(r); if (!r.ok) setChairs(!on); }); }} />
          <span>
            <span className="font-medium text-text">Department chairs can verify clubs placed in their department</span>
            <span className="mt-0.5 block text-[12.5px] text-muted">Off: only the dean&apos;s office verifies. Either way, campus admins can verify any club.</span>
          </span>
        </label>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} className={cn("text-sm", msg.ok ? "text-ok" : "text-danger")}>{msg.message}</p>}
    </div>
  );
}
