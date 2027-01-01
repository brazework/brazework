"use client";
import { spark } from "@/components/light/backdrop";
import { Flame } from "@/components/light/flame";
import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { answerVouch } from "@/lib/vouches";
import { KNOWS_STARTERS, OWN_WORDS_MIN, SAW_STARTERS, ownWords, justSigned, recallSigner, rememberSigner, startWith } from "@/lib/signer-ease";

// The two questions that make a signature mean something (what you saw, how you know their work), then
// sign or decline. What they write is shown on the member's record with their name and domain.
// Easier without being emptier (2026-11-29): your name and role are remembered on this device for the
// next ask to the same address (filled in when you reach the name field), and a tap starts each answer with a phrase you finish in your own
// words. The database still asks for a real sentence (20+ characters of what you saw).
export function AnswerForm({ token, domain, email, member = "", work = "" }: { token: string; domain: string; email: string; /** Whose work it is, and which result. */ member?: string; work?: string }) {
  const [done, setDone] = useState<{ ok: boolean; message: string; signed?: boolean } | null>(null);
  const [pending, start] = useTransition();
  const [f, setF] = useState({ name: "", title: "", saw: "", knowsFrom: "" });
  // Signed from this device before: the name and role fill in when you reach the first field (on focus,
  // not on load, so the server and the browser draw the same empty form).
  const recall = () => {
    if (f.name || f.title) return;
    const r = recallSigner(email);
    if (r) setF((v) => ({ ...v, name: r.name, title: r.title }));
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const send = (vouch: boolean) => start(async () => {
    // A starter is only the first words: what they saw has to be theirs.
    if (vouch && ownWords(f.saw) < OWN_WORDS_MIN) { setDone({ ok: false, message: "Finish what you saw in your own words: what they did, and what showed it worked." }); return; }
    const r = await answerVouch({ token, vouch, ...f });
    if (r.ok && vouch) { rememberSigner(email, f.name, f.title); justSigned(email); }
    setDone({ ...r, signed: r.ok && vouch });
  });
  // A chip fills its own field and puts the cursor at the end of it, ready to finish the sentence
  // (BRA-105). Focus moves inside the tap itself, so a phone keeps its keyboard up on that field (focus
  // from a later frame loses the tap, and a background tab may never run that frame); the caret goes to
  // the end once the new text is drawn.
  const caret = useRef<"saw" | "knowsFrom" | null>(null);
  const fieldOf = (k: "saw" | "knowsFrom") => document.getElementById(`vouch-${k}`) as HTMLTextAreaElement | HTMLInputElement | null;
  const starter = (k: "saw" | "knowsFrom", phrase: string) => () => {
    setF((v) => ({ ...v, [k]: startWith(v[k], phrase) }));
    caret.current = k;
    fieldOf(k)?.focus();
  };
  useLayoutEffect(() => {
    const k = caret.current;
    if (!k) return;
    caret.current = null;
    const el = fieldOf(k);
    if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
  }, [f]);

  const who = member.split(" ")[0] || "They";
  useEffect(() => { if (done?.signed) spark(); }, [done]);
  if (done?.ok) return (
    <div className="vd">
      {done.signed ? <>
        <Flame size={120} className="vd-flame" />
        <p className="vd-work">{work}</p>
        <p className="vd-ink bw-script" aria-hidden="true">{f.name}</p>
        <p role="status" className="vd-by"><BadgeCheck aria-hidden="true" /> {done.message}</p>
        <h2>What your name does now</h2>
        <p>{who} can send this with anything they go for: an internship, a lab, a job. Whoever opens it sees your name, your role and {domain}, and what you wrote. Nobody gets your email address from it.</p>
      </> : <p role="status" className="vd-by">{done.message}</p>}
      {/* Signer tools (signer-tools.sql), and the people who sign are builders too (FIX-129). */}
      <ul>
        <li><Link href="/signed"><b>Keep a list of what you&apos;ve signed</b><span>For recommendation letters and reviews. Sign in with {email}.</span></Link></li>
        <li><Link href="/signup?ref=signer"><b>Start your own record</b><span>Build real work, get it verified, and see where it can take you. Free to start, and your name is already filled in.</span></Link></li>
      </ul>
    </div>
  );
  const field = "mt-1.5 w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-base outline-none transition focus:border-line-strong";
  const chip = "min-h-9 rounded-full border border-line px-3 py-1 text-[max(12px,0.8125rem)] text-text-2 transition hover:border-line-strong hover:text-text";
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); send(true); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">Your name<input required minLength={2} maxLength={80} autoComplete="name" value={f.name} onFocus={recall} onChange={set("name")} className={field} /></label>
        <label className="text-sm font-medium">Your role <span className="font-normal text-faint">(optional)</span><input maxLength={80} placeholder="e.g. Staff Engineer" autoComplete="organization-title" value={f.title} onChange={set("title")} className={field} /></label>
      </div>
      <div>
        <label className="text-sm font-medium" htmlFor="vouch-saw">What did you see them do?</label>
        <textarea id="vouch-saw" required minLength={20} maxLength={600} rows={3} placeholder="e.g. I reviewed the change and watched the test. It did what this says." value={f.saw} onChange={set("saw")} className={field} />
        <div role="group" aria-label="Start your answer" className="mt-2 flex flex-wrap gap-1.5">
          {SAW_STARTERS.map((p) => <button key={p} type="button" onMouseDown={(e) => e.preventDefault()} onClick={starter("saw", p)} className={chip}>{p}…</button>)}
        </div>
      </div>
      <div>
        <label className="text-sm font-medium" htmlFor="vouch-knowsFrom">How do you know their work?</label>
        <input id="vouch-knowsFrom" required minLength={3} maxLength={300} placeholder="e.g. We're on the same team" value={f.knowsFrom} onChange={set("knowsFrom")} className={field} />
        <div role="group" aria-label="Start your answer" className="mt-2 flex flex-wrap gap-1.5">
          {KNOWS_STARTERS.map((p) => <button key={p} type="button" onMouseDown={(e) => e.preventDefault()} onClick={starter("knowsFrom", p)} className={chip}>{p}…</button>)}
        </div>
      </div>
      <p className="text-[max(12px,0.8125rem)] leading-normal text-muted">Shown on their record as your name, role and <b className="font-medium">{domain}</b>, with what you wrote. You sign as yourself, as someone who saw it, not on behalf of your employer.</p>
      {done && !done.ok && <p role="alert" className="text-sm text-danger">{done.message}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}><BadgeCheck className="size-4" /> Sign it</Button>
        <Button type="button" variant="outline" disabled={pending} onClick={() => send(false)}>I can&apos;t sign this</Button>
      </div>
    </form>
  );
}
