"use client";
import { Check, Loader2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { answerIntro, introOpened } from "@/lib/career-actions";

// The other end of an introduction (supabase/career.sql): whoever the member sent this link to can say they'd like
// to talk, without an account. The look is counted here, in the browser, so a link preview never counts as one.
export function IntroAnswer({ token, first, company, answered, mine }: { token: string; first: string; company: string; answered: boolean; mine: boolean }) {
  const [state, setState] = useState<"ask" | "form" | "yes" | "no">("ask");
  const [f, setF] = useState({ name: "", email: "", words: "" });
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  useEffect(() => { if (!mine) introOpened(token).catch(() => {}); }, [token, mine]);
  const answer = (yes: boolean) => start(async () => {
    const r = await answerIntro(token, yes, f.name, f.email, f.words);
    if (r.ok) setState(yes ? "yes" : "no"); else setMsg(r.message);
  });
  const field = "mt-1.5 h-11 w-full rounded-xl border border-line bg-bg px-3.5 text-[0.9375rem] outline-none transition focus:border-line-strong";
  const box = "mt-6 rounded-3xl border border-line bg-surface p-6 sm:p-8 print:hidden";
  if (mine) return <p className="mt-6 rounded-2xl border border-line bg-surface-2/60 px-4 py-3 text-sm leading-relaxed text-text-2 print:hidden">This is the page {company} sees when they open your link. They can also ask to talk to you here. Your own visits aren&apos;t counted.</p>;
  if (state === "yes" || state === "no" || answered) return <p role="status" className={`${box} flex items-start gap-2.5 text-[0.9375rem]`}><Check className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden="true" />{state === "yes" ? `Sent. ${first} has your note and your email, and will write back.` : state === "no" ? `Thanks for looking. ${first} will see it isn't the right time.` : `${first} already has an answer from this link.`}</p>;
  return (
    <section aria-labelledby="talk" className={box}>
      <h2 id="talk" className="text-[1.375rem] leading-tight font-semibold tracking-[-0.022em]">Want to talk to {first}?</h2>
      {state === "ask" ? (
        <>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">{first} sent this to {company}. You don&apos;t need an account.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={() => setState("form")} className="btn-ink inline-flex h-11 items-center rounded-full px-5 text-[0.9375rem] font-medium">Yes, let&apos;s talk</button>
            <button type="button" disabled={pending} onClick={() => answer(false)} className="inline-flex h-11 items-center rounded-full px-4 text-[max(13px,0.9062rem)] text-muted transition hover:bg-hover hover:text-text">Not right now</button>
          </div>
        </>
      ) : (
        <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); answer(true); }}>
          <label className="text-sm font-medium">Your name<input required minLength={2} maxLength={80} autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={field} /></label>
          <label className="text-sm font-medium">Your work email<input required type="email" maxLength={254} autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={field} /></label>
          <label className="text-sm font-medium sm:col-span-2">A line for {first} <span className="font-normal text-muted">(optional)</span><textarea rows={3} maxLength={600} value={f.words} onChange={(e) => setF({ ...f, words: e.target.value })} className={`${field} h-auto py-2.5`} /></label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={pending} className="btn-ink inline-flex h-11 items-center gap-2 rounded-full px-5 text-[0.9375rem] font-medium disabled:opacity-50">{pending && <Loader2 className="size-4 animate-spin" />}Send to {first}</button>
            <p className="mt-2.5 text-[max(12px,0.8125rem)] text-muted">Only {first} gets this.</p>
          </div>
        </form>
      )}
      {msg && <p role="alert" className="mt-3 text-[max(13px,0.875rem)] text-danger">{msg}</p>}
    </section>
  );
}
