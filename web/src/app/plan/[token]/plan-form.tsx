"use client";
import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { answerClassPlan } from "@/lib/class-signoffs";
import { recallSigner, rememberSigner } from "@/lib/signer-ease";

// Sign the team's plan, or decline it (supabase/class-signoffs.sql answer_class_plan). Your name and role
// go on the plan with today's date; a note to the team is optional. As on the vouch page, your name and
// role are remembered on this device for the next ask to the same address.
export function PlanForm({ token, email }: { token: string; email: string }) {
  const [done, setDone] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const [f, setF] = useState({ name: "", title: "", note: "" });
  const recall = () => {
    if (f.name || f.title) return;
    const r = recallSigner(email);
    if (r) setF((v) => ({ ...v, name: r.name, title: r.title }));
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const send = (sign: boolean) => start(async () => {
    const r = await answerClassPlan({ token, sign, ...f });
    if (r.ok && sign) rememberSigner(email, f.name, f.title);
    setDone(r);
  });

  if (done?.ok) return (
    <>
      <p role="status" className="mt-6 flex items-start gap-2 rounded-xl border border-line bg-surface-2/60 p-4 text-sm"><BadgeCheck className="mt-0.5 size-4 shrink-0" /> {done.message}</p>
      <p className="mt-4 text-sm text-muted">At the end of the project, the team can ask you to sign the result the same way. Signed in to Brazework as <b className="font-medium text-text-2">{email}</b>, you&apos;ll find the class and every team&apos;s project on your <Link href="/school" className="font-medium text-text underline underline-offset-4">school page</Link>.</p>
    </>
  );
  const field = "mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none transition focus:border-line-strong";
  return (
    <form className="mt-6 flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); send(true); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">Your name<input required minLength={2} maxLength={80} autoComplete="name" value={f.name} onFocus={recall} onChange={set("name")} className={field} /></label>
        <label className="text-sm font-medium">Your role <span className="font-normal text-faint">(optional)</span><input maxLength={80} placeholder="e.g. Professor" autoComplete="organization-title" value={f.title} onChange={set("title")} className={field} /></label>
      </div>
      <label className="text-sm font-medium">A note to the team <span className="font-normal text-faint">(optional)</span>
        <textarea maxLength={600} rows={3} placeholder="e.g. Good scope. Calibrate before the first tunnel run." value={f.note} onChange={set("note")} className={field} />
      </label>
      <p className="text-xs text-faint">Shown on the project as your name and role, with the date you signed. The note goes to the team.</p>
      {done && !done.ok && <p role="alert" className="text-sm text-danger">{done.message}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}><BadgeCheck className="size-4" /> Sign the plan</Button>
        <Button type="button" variant="outline" disabled={pending} onClick={() => send(false)}>Not this plan</Button>
      </div>
    </form>
  );
}
