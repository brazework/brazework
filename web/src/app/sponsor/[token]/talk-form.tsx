"use client";
import { Loader2, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { writeToTeam } from "@/lib/sponsors";

// "Talk to this team" (supabase/capstone-sponsors.sql, BRA-32): the sponsor writes a short message from
// their follow link, with no account. The team and their professor see it in Brazework; the students
// also get an email. Replies come back to the sponsor's address through Brazework.
export function TalkForm({ token, team }: { token: string; team: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const send = () => start(async () => {
    const r = await writeToTeam(token, name, body);
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) { setBody(""); router.refresh(); }
  });
  const field = "mt-1 block w-full rounded-lg border border-line bg-surface px-3 text-[0.9375rem] text-text outline-none focus-visible:border-line-strong focus-visible:ring-2 focus-visible:ring-line-strong/40";
  return (
    <form onSubmit={(e) => { e.preventDefault(); send(); }} className="mt-3 space-y-3" aria-label="Write to the team">
      <label className="block text-xs text-muted">Your name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" className={`${field} h-10`} /></label>
      <label className="block text-xs text-muted">Message to {team}
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={1000} placeholder="Ask about their progress, set up a demo, or say what you'd like to see next." className={`${field} py-2`} />
      </label>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="submit" disabled={pending || name.trim().length < 2 || body.trim().length < 10} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-sm font-medium text-on-accent transition hover:opacity-90 disabled:opacity-40">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send to the team
        </button>
        <span className="text-xs text-faint">{body.length}/1000</span>
      </div>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-text-2" : "text-danger"}`}>{msg.text}</p>}
    </form>
  );
}
