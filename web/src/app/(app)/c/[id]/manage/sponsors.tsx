"use client";
import { Handshake, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { answerClubSponsor, endClubSponsor } from "@/lib/club-sponsors";

// The club's sponsors (sponsor-listings.sql, Linear BRA-108). Brazework sets an offer up once the company
// has paid; the club's owner or admins accept it here. Once accepted, the club shows "Sponsored by
// [Company]" and the company sees the club's projects (private ones too) and events, never its members.
export type ClubSponsorRow = { id: number; company: string; term: string; starts_on: string; ends_on: string | null; status: "offered" | "active"; live: boolean };

export function ClubSponsors({ cid, rows }: { cid: string; rows: ClubSponsorRow[] }) {
  const [list, setList] = useState(rows);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [, start] = useTransition();
  const act = (id: number, what: "accept" | "decline" | "end") => {
    setBusy(id);
    start(async () => {
      const r = what === "end" ? await endClubSponsor(cid, id) : await answerClubSponsor(cid, id, what === "accept");
      setMsg({ ok: r.ok, text: r.message });
      if (r.ok) setList((l) => what === "accept" ? l.map((x) => (x.id === id ? { ...x, status: "active" } : x)) : l.filter((x) => x.id !== id));
      setBusy(null);
    });
  };
  const btn = "inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium transition disabled:opacity-50";
  return (
    <div>
      <h2 className="text-base font-semibold">Sponsors</h2>
      <p className="mt-1 text-sm text-muted">When a company sponsors your club, Brazework sets it up and you accept it here. The club then shows &ldquo;Sponsored by&rdquo; the company, and the company sees your club&apos;s projects (private ones too) and upcoming events in its portal. It never sees your member list.</p>
      <ul className="mt-4 flex flex-col gap-2">
        {list.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-4 py-3 text-sm">
            <Handshake className="size-4 text-muted" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{s.company}</p>
              <p className="text-xs text-muted">{s.term}{s.ends_on ? ` · until ${new Date(s.ends_on).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}` : ""} · {s.status === "offered" ? "waiting for you" : s.live ? "live" : "starts soon"}</p>
            </div>
            {s.status === "offered" ? (
              <div className="flex gap-2">
                <button type="button" disabled={busy === s.id} onClick={() => act(s.id, "accept")} className={`${btn} bg-accent text-on-accent hover:opacity-90`}>{busy === s.id && <Loader2 className="size-4 animate-spin" />} Accept</button>
                <button type="button" disabled={busy === s.id} onClick={() => act(s.id, "decline")} className={`${btn} border border-line hover:bg-hover`}>Decline</button>
              </div>
            ) : (
              <button type="button" disabled={busy === s.id} onClick={() => act(s.id, "end")} className={`${btn} border border-line hover:bg-hover`}>End</button>
            )}
          </li>
        ))}
        {!list.length && <li className="text-sm text-muted">No sponsors yet. A company that wants to sponsor your club can ask from the club page.</li>}
      </ul>
      {msg && <p role="status" className={`mt-3 text-xs ${msg.ok ? "text-ok" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}
