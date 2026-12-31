"use client";
import { Check, Copy, Loader2, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { askConfirm } from "@/components/app/confirm-dialog";
import { Panel } from "@/components/app/page-ui";
import { Button, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { torchAppeal, torchDelete, torchLeave, torchRevoke, torchShare, torchShowOnProof, torchStartMine, type ProofChoices } from "@/lib/torch/actions";
import { FieldOptions } from "@/components/torch/field-options";
import { BUILD_KEY, cleanBuild } from "@/lib/front-door";

// The signed-in side of Torch interviews (Linear BRA-163): start one about your own work (or a club
// result that's already verified), share the receipt with a company, turn a link off, ask a person to
// look again, or delete it all.
const label = "flex min-w-0 flex-col gap-1.5 text-[max(12px,0.8125rem)] font-medium text-text-2";
// What they typed on the front page, kept in this browser through sign-up (lib/front-door.ts).
const never = () => () => {};
const typed = () => { try { return cleanBuild(localStorage.getItem(BUILD_KEY) ?? "").slice(0, 140); } catch { return ""; } };

type Ms = { id: string; title: string; community_name: string | null };

export function StartForm({ milestones, start: named = "" }: { milestones: Ms[]; /** Already named, from a card. */ start?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [from, setFrom] = useState("");
  const kept = useSyncExternalStore(never, typed, () => "");
  const submit = (fd: FormData) => start(async () => {
    setError("");
    const ms = milestones.find((m) => m.id === from);
    const r = await torchStartMine({
      origin: ms ? "club" : "self_started",
      title: String(fd.get("title") ?? "") || ms?.title || "",
      field: String(fd.get("field") ?? ""),
      skills: String(fd.get("skills") ?? "").split(","),
      described: fd.get("described") === "on",
      milestone: ms?.id,
    });
    if (!r.ok) return setError(r.message);
    try { localStorage.removeItem(BUILD_KEY); } catch {}
    router.push(`/work/receipts/${r.id}`);
  });
  return (
    <form action={submit} aria-label="Tell Torch what you built" className="grid gap-4">
      <div className="ck-fields grid gap-4">
        <label className={label}>What did you build, fix or figure out?<input key={kept} name="title" required={!from} maxLength={140} defaultValue={named || kept} placeholder="A bracket that kept cracking" className={inputCls} /></label>
        <label className={label}>Field<select name="field" required defaultValue="" className={inputCls}><FieldOptions /></select></label>
      </div>
      <label className="flex items-center gap-2.5 text-sm text-text-2"><input type="checkbox" name="described" className="size-4 accent-[var(--accent)]" /> This work is confidential, so I&apos;ll describe it</label>
      <details className="group text-sm">
        <summary className="cursor-pointer text-muted underline-offset-4 hover:text-text hover:underline">Add a skill{milestones.length > 0 ? " or start from a club result" : ""}</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={label}>A skill it shows<input name="skills" placeholder="CAD, tolerance stack-up" className={inputCls} /></label>
          {milestones.length > 0 && (
            <label className={label}>A verified club result
              <select value={from} onChange={(e) => setFrom(e.target.value)} className={inputCls}>
                <option value="">Something else I built</option>
                {milestones.map((m) => <option key={m.id} value={m.id}>{m.title}{m.community_name ? ` · ${m.community_name}` : ""}</option>)}
              </select>
            </label>
          )}
        </div>
      </details>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" size="lg" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : null} Start with Torch</Button>
        <p className="text-[max(12px,0.8438rem)] text-muted">Three questions, about ten minutes. Only you see the card until you share it.</p>
      </div>
    </form>
  );
}

export function ShareForm({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string; link?: string }>({ ok: false, text: "" });
  const [copied, setCopied] = useState(false);
  const submit = (fd: FormData) => start(async () => {
    const r = await torchShare(id, String(fd.get("email") ?? ""));
    if (!r.ok) return setMsg({ ok: false, text: r.message });
    setMsg({ ok: true, text: r.emailed ? "Sent. Here's the link too:" : "Here's the link to send:", link: r.link });
    router.refresh();
  });
  return (
    <div>
      <form action={submit} aria-label="Share your card" className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className={cn(label, "flex-1")}>Their email<input name="email" type="email" required maxLength={254} autoComplete="off" placeholder="recruiter@company.com" className={inputCls} /></label>
        <Button type="submit" disabled={pending} className="shrink-0 sm:h-10">{pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Share</Button>
      </form>
      {msg.text && <p role={msg.ok ? "status" : "alert"} className={cn("mt-2.5 text-sm", msg.ok ? "text-ok" : "text-danger")}>{msg.text}</p>}
      {msg.link && (
        <div className="mt-2 flex items-center gap-2">
          <input readOnly value={msg.link} aria-label="Card link" className={cn(inputCls, "font-mono text-xs")} onFocus={(e) => e.currentTarget.select()} />
          <Button variant="outline" onClick={async () => { await navigator.clipboard.writeText(msg.link!); setCopied(true); }} aria-label="Copy the link">{copied ? <Check className="size-4" /> : <Copy className="size-4" />}</Button>
        </div>
      )}
    </div>
  );
}

function useAct() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const act = (fn: () => Promise<{ ok: boolean; message?: string }>, then?: () => void) => start(async () => {
    setError("");
    const r = await fn();
    if (!r.ok) setError(r.message ?? "Something went wrong."); else if (then) then(); else router.refresh();
  });
  return { pending, error, act, router };
}

export function RevokeShare({ shareId, email }: { shareId: string; email: string }) {
  const { pending, error, act } = useAct();
  return <>
    <button type="button" disabled={pending} onClick={async () => { if (await askConfirm({ title: `Turn off the link sent to ${email}?`, body: "It stops working at once. You can share again later.", confirmLabel: "Turn off", danger: true })) act(() => torchRevoke(shareId)); }}
      className="text-xs text-muted underline-offset-2 hover:text-text hover:underline disabled:opacity-50">{pending ? "Turning off…" : "Turn off"}</button>
    {error && <span role="alert" className="ml-2 text-xs text-danger">{error}</span>}
  </>;
}

export function AppealButton({ id }: { id: string }) {
  const { pending, error, act } = useAct();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);
  if (done) return <p role="status" className="text-sm text-ok">Thanks. A person on the Brazework team will look at it.</p>;
  if (!open) return <Button variant="ghost" onClick={() => setOpen(true)}>Ask a person to look again</Button>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); act(() => torchAppeal(id, note), () => setDone(true)); }} className="flex flex-col gap-2">
      <label className={label}>What did Torch get wrong?<textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} required minLength={10} className={inputCls} /></label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button type="submit" disabled={pending || note.trim().length < 10} className="self-start">Send to a person</Button>
    </form>
  );
}

export function DeleteInterview({ id }: { id: string }) {
  const { pending, error, act, router } = useAct();
  return <>
    <Button variant="ghost" disabled={pending} className="text-danger"
      onClick={async () => { if (await askConfirm({ title: "Delete this interview?", body: "Your files, answers and card are deleted, and every shared link stops working. This can't be undone.", confirmLabel: "Delete", danger: true })) act(() => torchDelete(id), () => router.push("/work/receipts")); }}>
      {pending ? <Loader2 className="size-4 animate-spin" /> : null} Delete it all</Button>
    {error && <span role="alert" className="text-xs text-danger">{error}</span>}
  </>;
}

/** Start a line on their record from the card, already typed (week-composer.tsx reads it). */
export function LogIt({ text }: { text: string }) {
  const router = useRouter();
  return <Button variant="outline" onClick={() => { try { localStorage.setItem(BUILD_KEY, cleanBuild(text)); } catch {} router.push("/feed"); }}>Add this work to my record</Button>;
}

export function LeaveCard({ id, company }: { id: string; company: string }) {
  const { pending, error, act, router } = useAct();
  return <>
    <Button variant="ghost" disabled={pending} onClick={async () => { if (await askConfirm({ title: "Take this card out of your account?", body: `Links you sent stop working. ${company} keeps the brief you sent them.`, confirmLabel: "Take it out", danger: true })) act(() => torchLeave(id), () => router.push("/work/receipts")); }}>
      {pending ? <Loader2 className="size-4 animate-spin" /> : null} Take it out of my account</Button>
    {error && <span role="alert" className="text-xs text-danger">{error}</span>}
  </>;
}

/** Pick which clear answers anyone can read on the signed result's proof page (supabase/proof-page.sql).
 *  Nothing is picked for them, and each shows exactly as it will read there. */
export function ProofAnswers({ id, choices }: { id: string; choices: ProofChoices }) {
  const { pending, error, act, router } = useAct();
  const [picks, setPicks] = useState<number[]>(choices.shown);
  const [said, setSaid] = useState("");
  const on = choices.shown.length > 0, page = `/v/${encodeURIComponent(choices.milestone_id)}`;
  const same = picks.length === choices.shown.length && picks.every((p) => choices.shown.includes(p));
  const save = (turns: number[], done: string) => { setSaid(""); act(() => torchShowOnProof(id, turns), () => { setPicks(turns); setSaid(done); router.refresh(); }); };
  return (
    <Panel id="proof" className="mt-6 scroll-mt-6 p-5">
      <h2 className="font-semibold">Show your answers on your proof page</h2>
      <p className="mt-1 text-sm text-muted">Anyone with the link to “{choices.title}” can read the ones you pick, word for word. You can take them off any time.</p>
      <fieldset className="mt-4 flex flex-col gap-2.5" disabled={pending}>
        <legend className="sr-only">Answers to show</legend>
        {choices.answers.map((a) => (
          <label key={a.seq} className="flex cursor-pointer gap-3 rounded-xl border border-line p-4 transition hover:bg-hover has-checked:border-brand">
            <input type="checkbox" checked={picks.includes(a.seq)} onChange={(e) => { setSaid(""); setPicks(e.target.checked ? [...picks, a.seq] : picks.filter((p) => p !== a.seq)); }} disabled={!picks.includes(a.seq) && picks.length >= 3} className="mt-1 size-4 shrink-0 accent-[var(--brand)]" />
            <span className="min-w-0"><span className="block text-[max(12px,0.8438rem)] text-muted">{a.q}</span><span className="mt-1 block text-[0.9375rem] leading-relaxed break-words whitespace-pre-line">{a.a}</span></span>
          </label>
        ))}
      </fieldset>
      {choices.replaces && !on && <p className="mt-3 text-[max(12px,0.8125rem)] text-muted">This replaces the answers from another interview that are on that page now.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button disabled={pending || same || !picks.length} onClick={() => save(picks, "They're on your proof page.")}>{pending ? <Loader2 className="size-4 animate-spin" /> : null} {on ? "Save changes" : "Show on my proof page"}</Button>
        {on && <Button variant="ghost" disabled={pending} onClick={() => save([], "Taken off your proof page.")}>Take them off</Button>}
        <a href={page} target="_blank" rel="noopener noreferrer" className="text-sm text-muted underline-offset-4 hover:text-text hover:underline">Open the proof page</a>
      </div>
      {said && <p role="status" className="mt-2.5 text-sm text-ok">{said}</p>}
      {error && <p role="alert" className="mt-2.5 text-sm text-danger">{error}</p>}
    </Panel>
  );
}
