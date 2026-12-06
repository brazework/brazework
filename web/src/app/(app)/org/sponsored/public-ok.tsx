"use client";
import { Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { setSponsorPublicOk } from "@/lib/club-sponsors";

// The sponsor's half of a private project going public (BRA-108): agreeing never publishes anything by
// itself; the team still decides when. Withdrawing keeps it private until the sponsor agrees again.
export function PublicOk({ projectId, initial }: { projectId: string; initial: boolean }) {
  const [ok, setOk] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const flip = () => start(async () => {
    const r = await setSponsorPublicOk(projectId, !ok);
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) setOk(!ok);
  });
  return (
    <div className="mt-3">
      <p className="text-sm text-text-2">
        {ok ? "You've agreed this project can go public. The team decides when." : "This project stays private until you agree it can go public. The team still decides when."}
      </p>
      <button type="button" onClick={flip} disabled={pending} className={`mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium transition disabled:opacity-50 ${ok ? "border border-line hover:bg-hover" : "bg-accent text-on-accent hover:opacity-90"}`}>
        {pending && <Loader2 className="size-4 animate-spin" />} {ok ? "Keep it private" : "Agree it can go public"}
      </button>
      {msg && <p role="status" className={`mt-2 text-xs ${msg.ok ? "text-ok" : "text-danger"}`}>{msg.text}</p>}
    </div>
  );
}
