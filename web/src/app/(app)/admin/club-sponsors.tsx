"use client";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Panel } from "@/components/app/page-ui";
import { Kicker } from "@/components/ui";
import { endClubSponsor, offerClubSponsor } from "@/lib/club-sponsors";

// Club sponsorships (sponsor-listings.sql, Linear BRA-108): once a company has paid (or a pilot is agreed),
// offer the sponsorship here; the club's owner or admins accept it from Manage → Sponsors.
export type AdminClubSponsor = { id: number; club_id: string; club: string; org_id: string; company: string; term: string; starts_on: string; ends_on: string | null; status: "offered" | "active"; live: boolean };

export function AdminClubSponsors({ rows, companies }: { rows: AdminClubSponsor[]; companies: { id: string; name: string }[] }) {
  const [club, setClub] = useState("");
  const [org, setOrg] = useState("");
  const [term, setTerm] = useState("");
  const [starts, setStarts] = useState("");
  const [ends, setEnds] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const field = "mt-1 block h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-text outline-none focus:border-line-strong";
  const clubId = club.trim().replace(/^.*\/c\//, "").replace(/[/?#].*$/, "");
  const offer = () => start(async () => {
    const r = await offerClubSponsor(clubId, org, term, starts, ends);
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) { setClub(""); setTerm(""); setStarts(""); setEnds(""); }
  });
  const end = (s: AdminClubSponsor) => start(async () => { const r = await endClubSponsor(s.club_id, s.id); setMsg({ ok: r.ok, text: r.message }); });

  return (
    <section className="mt-8" aria-label="Club sponsorships">
      <Kicker>Club sponsorships · {rows.length}</Kicker>
      <p className="mt-1 text-xs text-faint">Set one up once the company has paid or a pilot is agreed. The club accepts it, then shows &ldquo;Sponsored by&rdquo; the company.</p>
      <Panel className="mt-3 grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
        <label className="text-xs text-muted">Club (its link or ID)<input value={club} onChange={(e) => setClub(e.target.value)} placeholder="https://brazework.com/c/…" className={field} /></label>
        <label className="text-xs text-muted">Company (verified)
          <select value={org} onChange={(e) => setOrg(e.target.value)} className={field}>
            <option value="">Pick a company</option>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted">Term<input value={term} onChange={(e) => setTerm(e.target.value)} maxLength={40} placeholder="Spring 2027" className={field} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-muted">Starts<input type="date" value={starts} onChange={(e) => setStarts(e.target.value)} className={field} /></label>
          <label className="text-xs text-muted">Ends<input type="date" value={ends} onChange={(e) => setEnds(e.target.value)} className={field} /></label>
        </div>
        <div className="flex items-center gap-3 sm:col-span-2">
          <button type="button" onClick={offer} disabled={pending || !clubId || !org || term.trim().length < 2} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-sm font-medium text-on-accent transition hover:opacity-90 disabled:opacity-40">
            {pending && <Loader2 className="size-4 animate-spin" />} Offer to the club
          </button>
          {msg && <p role="status" className={`text-xs ${msg.ok ? "text-ok" : "text-danger"}`}>{msg.text}</p>}
        </div>
      </Panel>
      <div className="mt-3 flex flex-col gap-2">
        {rows.map((s) => (
          <Panel key={s.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium"><Link href={`/c/${s.club_id}`} className="hover:underline">{s.club}</Link> · {s.company}</p>
              <p className="text-xs text-muted">{s.term} · {s.status === "offered" ? "waiting for the club" : s.live ? "live" : "starts soon"}</p>
            </div>
            <button type="button" onClick={() => end(s)} disabled={pending} className="inline-flex h-9 items-center rounded-lg border border-line px-3.5 text-sm font-medium transition hover:bg-hover disabled:opacity-50">End</button>
          </Panel>
        ))}
      </div>
    </section>
  );
}
