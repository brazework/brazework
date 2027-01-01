"use client";
import { Building2, Loader2, MessageSquare } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { SponsorMessage } from "@/lib/sponsors";
import { replyToSponsor } from "@/lib/sponsors";

// What the capstone sponsor and the team wrote each other (supabase/capstone-sponsors.sql, BRA-32), for
// the team and the class's faculty. A reply goes back through Brazework: the sponsor gets it by email
// with a link to write back, and nobody's address is shared unless they write it.
export function SponsorThread({ projectId, company, messages, canReply }: { projectId: string; company: string; messages: SponsorMessage[]; canReply: boolean }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const send = () => start(async () => {
    const r = await replyToSponsor(projectId, body);
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) { setBody(""); router.refresh(); }
  });
  const when = (at: string) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return (
    <section id="sponsor" aria-labelledby="sponsor-thread-h" className="scroll-mt-24 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="sponsor-thread-h" className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight"><MessageSquare className="size-5 text-muted" aria-hidden="true" /> {company}</h2>
        <span className="text-xs text-muted">Your sponsor, the team and your professor see this</span>
      </div>
      {messages.length ? (
        <ol aria-label={`Messages with ${company}`} className="mt-4 space-y-3">
          {messages.map((m) => (
            <li key={m.id} className={m.from_sponsor ? "rounded-xl border border-line bg-surface-2/60 p-3" : "rounded-xl border border-line p-3"}>
              <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
                {m.from_sponsor && <Building2 className="size-3.5" aria-hidden="true" />}
                <span className="font-medium text-text-2">{m.name}</span>{m.from_sponsor ? <> · {m.company ?? company}</> : null} · <time dateTime={m.at}>{when(m.at)}</time>
              </p>
              <p className="mt-1 text-[0.9375rem] whitespace-pre-wrap text-text">{m.body}</p>
            </li>
          ))}
        </ol>
      ) : <p className="mt-3 text-sm text-muted">Nothing yet. When someone at {company} writes from their email, it shows here and you&apos;re notified.</p>}
      {canReply && (
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="mt-4 space-y-2">
          <label className="block text-xs text-muted">Reply to {company}
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={1000} className="mt-1 block w-full rounded-lg border border-line bg-surface px-3 py-2 text-[0.9375rem] text-text outline-none focus-visible:border-line-strong focus-visible:ring-2 focus-visible:ring-line-strong/40" />
          </label>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <button type="submit" disabled={pending || body.trim().length < 2} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3.5 text-sm font-medium transition hover:bg-hover disabled:opacity-40">
              {pending && <Loader2 className="size-4 animate-spin" />} Send reply
            </button>
            <span className="text-xs text-faint">Brazework emails it to them. Your address stays private unless you write it.</span>
          </div>
          {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-text-2" : "text-danger"}`}>{msg.text}</p>}
        </form>
      )}
    </section>
  );
}
