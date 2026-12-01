"use client";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setSponsorEmails } from "@/lib/sponsors";

// Stop (or restart) a sponsor's emails about this project, from their follow link.
export function EmailSwitch({ token, email, following }: { token: string; email: string; following: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(following);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const flip = () => start(async () => {
    const r = await setSponsorEmails(token, !on);
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) { setOn(!on); router.refresh(); }
  });
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="min-w-0 text-muted">{on ? <>Emails about this team go to <b className="font-medium text-text-2">{email}</b>.</> : <>Emails to <b className="font-medium text-text-2">{email}</b> are stopped.</>}</p>
      <button type="button" onClick={flip} disabled={pending} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line px-3.5 text-sm font-medium transition hover:bg-hover disabled:opacity-50">
        {pending && <Loader2 className="size-4 animate-spin" />}{on ? "Stop these emails" : "Start them again"}
      </button>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`w-full text-xs ${msg.ok ? "text-muted" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}
