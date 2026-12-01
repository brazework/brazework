"use client";
import { Clock, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { SchoolLinkDecision } from "@/components/clubs/school-link-decision";
import { inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { placeItem, setChairsVerify, type CampusState } from "@/lib/campus-admins";
import { placementLevels, type ScopeRow } from "@/lib/school-scope";
import { waitedFor } from "@/lib/school-requests";

// Clubs waiting for the school to verify them (supabase/campus-admins-b.sql, Linear BRA-7). The campus
// places each request in a college (and a department, if it likes); the dean's office of that college
// then verifies or declines it. Everyone sees only the requests in their own part of the school.
export type QueueRow = {
  community_id: string; club: string; school_name: string; requested_at: string; requester_first: string; requester_last: string;
  requester_email: string; unit_id: string | null; unit_name: string | null; can_decide: boolean; can_place: boolean; backers: number;
};

function Where({ row, rows }: { row: QueueRow; rows: ScopeRow[] }) {
  const levels = placementLevels(rows);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<CampusState | null>(null);
  if (!row.can_place) return <span className="text-xs text-muted">{row.unit_name ?? "Not placed yet"}</span>;
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <select aria-label={`Where ${row.club} sits`} disabled={pending} defaultValue={row.unit_id ?? "campus"} className={cn(inputCls, "h-9 w-auto max-w-[18rem]")}
        onChange={(e) => { const to = e.target.value === "campus" ? null : e.target.value; start(async () => setMsg(await placeItem("club", row.community_id, to))); }}>
        {!levels.some((l) => l.id === null) && row.unit_id === null && <option value="campus">Not placed yet</option>}
        {levels.map((l) => <option key={l.id ?? "campus"} value={l.id ?? "campus"}>{l.id === null ? "Not placed yet" : l.label}</option>)}
      </select>
      {pending && <Loader2 className="size-3.5 animate-spin text-muted" aria-label="Saving" />}
      {msg && !msg.ok && <span role="alert" className="text-xs text-danger">{msg.message}</span>}
    </span>
  );
}

export function ClubRequests({ domain, queue, rows, chairsVerify, campusAdmin }: { domain: string; queue: QueueRow[]; rows: ScopeRow[]; chairsVerify: boolean; campusAdmin: boolean }) {
  const [chairs, setChairs] = useState(chairsVerify);
  const [saving, start] = useTransition();
  const [msg, setMsg] = useState<CampusState | null>(null);
  return (
    <div className="flex flex-col gap-4">
      {queue.length === 0 ? (
        <p className="text-sm text-muted">No clubs are waiting for you.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-surface">
          {queue.map((r) => {
            const who = `${r.requester_first} ${r.requester_last}`.trim() || r.requester_email;
            return (
              <li key={r.community_id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 p-4">
                <div className="min-w-0">
                  <a href={`/c/${r.community_id}`} className="font-semibold hover:underline">{r.club}</a>
                  <p className="mt-0.5 text-xs text-muted">
                    Asked by {who}{r.requester_email && who !== r.requester_email ? ` (${r.requester_email})` : ""} · {r.backers === 1 ? "1 officer" : `${r.backers} officers`} with a confirmed @{domain} address
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1 text-xs text-faint"><Clock className="size-3.5" aria-hidden="true" /> {waitedFor(r.requested_at)}</p>
                </div>
                <div className="flex flex-wrap items-start gap-4">
                  <Where row={r} rows={rows} />
                  {r.can_decide ? <SchoolLinkDecision cid={r.community_id} /> : (
                    <span className="max-w-[16rem] text-xs text-muted">{r.unit_id ? "Waiting on the dean's office." : "Waiting for the campus to place it in a college."}</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {campusAdmin && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={chairs} disabled={saving} className="mt-0.5 size-4 accent-[var(--text)]"
            onChange={(e) => { const on = e.target.checked; setChairs(on); start(async () => { const r = await setChairsVerify(domain, on); setMsg(r); if (!r.ok) setChairs(!on); }); }} />
          <span>
            Department chairs can verify the clubs placed in their department
            <span className="block text-xs text-faint">Off: only the dean&apos;s office verifies. Either way, campus admins can verify any club.</span>
          </span>
        </label>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} className={cn("text-sm", msg.ok ? "text-ok" : "text-danger")}>{msg.message}</p>}
    </div>
  );
}
