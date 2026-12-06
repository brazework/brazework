"use client";
import { Building2, Loader2, MailX } from "lucide-react";
import { useState, useTransition } from "react";
import { Kicker } from "@/components/ui";
import { setProjectSponsor } from "@/lib/sponsors";

// A class project's capstone sponsor (supabase/capstone-sponsors.sql, Linear BRA-32). Everyone who
// can read the project sees the company; the project's owner and admins and the class's faculty name
// it and its people (up to 5 emails). Those people follow the team with no account: an email when a
// milestone is logged (with a link to sign it off) or signed.
// Once its company has a verified Brazework account (sponsor-listings.sql, BRA-108), the sponsor is linked to
// it: the company sees the project in its portal, and a private project goes public only when both agree.
export type SponsorView = { company: string; signed: number; can_edit: boolean; contacts: { email: string; stopped: boolean; last_sent: string | null }[] | null; org?: string | null; linked?: boolean; public_ok?: boolean };

export function SponsorPanel({ projectId, sponsor, canEdit, isPrivate = false }: { projectId: string; sponsor: SponsorView | null; canEdit: boolean; isPrivate?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [company, setCompany] = useState(sponsor?.company ?? "");
  const [emails, setEmails] = useState((sponsor?.contacts ?? []).map((c) => c.email).join("\n"));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  if (!sponsor && !canEdit) return null;
  const list = emails.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean);
  const save = (remove = false) => start(async () => {
    const r = await setProjectSponsor(projectId, remove ? "" : company, remove ? [] : list);
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) setEditing(false);
  });
  const field = "mt-1 block w-full rounded-lg border border-line bg-surface px-3 text-[15px] text-text outline-none focus:border-line-strong";

  return (
    <section aria-labelledby="sponsor-h" className="rounded-2xl border border-line bg-surface p-5">
      <Kicker><span id="sponsor-h">Capstone sponsor</span></Kicker>
      {sponsor && !editing && (
        <>
          <p className="mt-3 flex items-center gap-2 font-medium"><Building2 className="size-4 text-muted" aria-hidden="true" /> {sponsor.company}</p>
          <p className="mt-1 text-xs text-muted">{sponsor.signed ? `${sponsor.signed} result${sponsor.signed === 1 ? "" : "s"} signed off by the sponsor` : "Follows the team by email and signs off results they saw."}</p>
          {sponsor.linked && (
            <p className="mt-2 text-xs text-text-2">
              Linked to {sponsor.org ?? sponsor.company}&apos;s Brazework account: they see this project in their portal{isPrivate ? ", even while it's private" : ""}.
              {isPrivate && (sponsor.public_ok ? " They've agreed it can go public when you're ready." : " It stays private until they agree to make it public.")}
            </p>
          )}
          {sponsor.contacts && (
            <ul className="mt-3 space-y-1 text-[13px]">
              {sponsor.contacts.map((c) => (
                <li key={c.email} className="flex items-center gap-1.5 text-text-2">
                  <span className="truncate">{c.email}</span>
                  {c.stopped && <span className="inline-flex shrink-0 items-center gap-1 text-xs text-faint"><MailX className="size-3" aria-hidden="true" /> stopped the emails</span>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {!sponsor && !editing && <p className="mt-3 text-sm text-muted">Is a company sponsoring this project? Name it and its people: they get an email when the team logs a milestone, and sign off results they saw, with no account.</p>}
      {canEdit && !editing && (
        <button type="button" onClick={() => setEditing(true)} className="mt-3 inline-flex h-9 items-center rounded-lg border border-line px-3.5 text-sm font-medium transition hover:bg-hover">
          {sponsor ? "Change sponsor" : "Name the sponsor"}
        </button>
      )}
      {editing && (
        <div className="mt-3 space-y-3">
          <label className="block text-xs text-muted">Company<input value={company} onChange={(e) => setCompany(e.target.value)} maxLength={80} placeholder="Acme Robotics" className={`${field} h-10`} /></label>
          <label className="block text-xs text-muted">Their emails (up to 5)<textarea value={emails} onChange={(e) => setEmails(e.target.value)} rows={3} placeholder={"sam@acme.com\nlee@acme.com"} className={`${field} py-2`} /></label>
          <p className="text-xs text-muted">Each person gets a welcome email, then one when a milestone is logged (with a link to sign it off) or signed. Their signature shows their company&apos;s address, like any signer&apos;s.</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={pending || company.trim().length < 2 || !list.length} onClick={() => save()} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-sm font-medium text-on-accent transition hover:opacity-90 disabled:opacity-40">
              {pending && <Loader2 className="size-4 animate-spin" />} Save sponsor
            </button>
            <button type="button" onClick={() => setEditing(false)} className="inline-flex h-9 items-center rounded-lg px-3 text-sm text-muted hover:text-text">Cancel</button>
            {sponsor && <button type="button" disabled={pending} onClick={() => save(true)} className="ml-auto inline-flex h-9 items-center rounded-lg px-3 text-sm text-danger hover:underline">Remove</button>}
          </div>
        </div>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} className={`mt-3 text-sm ${msg.ok ? "text-text-2" : "text-danger"}`}>{msg.text}</p>}
    </section>
  );
}
