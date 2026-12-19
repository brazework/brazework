"use client";
import { CheckCircle2, Lock, Sparkles, TriangleAlert, Globe2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Button, Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { findLeaks } from "@/lib/leak-check";
import { CLAIM_MAX, type Metric, type WeeklyDrafts } from "@/lib/weekly-drafts";
import { NO_SEAL, SealPicker, type SealState } from "@/components/work/seal-picker";
import { askSignature, draftWeek, saveWeek } from "../actions";
import { localDay } from "@/lib/local-day";

const EXAMPLES: Record<string, string> = {
  engineer: "Finished the bracket redesign for the gimbal mount. FEA in SolidWorks, then qualification test on the shaker: passed at 1.5x design load. Weight down by 18% vs the old part.",
  student: "Our rocketry club's avionics board flew for the first time. I designed the power stage in KiCad and wrote the logging firmware; it recorded the whole 42 s flight at 500 Hz.",
  intern: "Automated the incoming-inspection report for machined parts with Python. Cut the weekly report from 3 hours to 20 minutes; the quality team uses it now.",
};

export const areaCls = "min-h-28 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[15px] leading-relaxed text-text placeholder:text-faint outline-none transition hover:border-line-strong focus:border-line-strong focus:ring-[3px] focus:ring-text/8";

export function LeakList({ claim, notes }: { claim: string; notes: string }) {
  const leaks = useMemo(() => findLeaks(claim, notes), [claim, notes]);
  if (!leaks.length) return <p className="flex items-center gap-1.5 text-xs text-emerald-700"><CheckCircle2 className="size-3.5" /> No code, links, part numbers or code names found. Still, read it once more: you know what&apos;s confidential.</p>;
  return (
    <ul className="flex flex-col gap-1">
      {leaks.map((l) => (
        <li key={`${l.kind}:${l.text}`} className={cn("flex items-start gap-1.5 text-xs", l.level === "block" ? "text-danger" : "text-amber-700")}>
          <TriangleAlert className="mt-px size-3.5 shrink-0" />
          <span><span className="font-mono">{l.text}</span>: {l.why}{l.level === "block" ? " Take it out to save." : ""}</span>
        </li>
      ))}
    </ul>
  );
}

export function WeekComposer({ first, stage }: { first: string; stage: string | null }) {
  const [notes, setNotes] = useState("");
  const [d, setD] = useState<WeeklyDrafts | null>(null);
  const [title, setTitle] = useState("");
  const [promo, setPromo] = useState("");
  const [claim, setClaim] = useState("");
  const [skills, setSkills] = useState("");
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [cleared, setCleared] = useState(false);
  const [seal, setSeal] = useState<SealState>(NO_SEAL);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [rel, setRel] = useState("manager");
  const [asked, setAsked] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const leaks = useMemo(() => findLeaks(claim, notes), [claim, notes]);
  const blocked = leaks.some((l) => l.level === "block");
  const warned = leaks.some((l) => l.level === "warn");

  const draft = () => start(async () => {
    setMsg(null);
    const r = await draftWeek(notes);
    if (!r.ok || !r.data) { setMsg({ ok: false, text: r.message }); return; }
    setD(r.data); setTitle(r.data.title); setPromo(r.data.promo.join("\n")); setClaim(r.data.claim);
    setSkills(r.data.skills.join(", ")); setMetrics(r.data.metrics); setCleared(false); setSeal(NO_SEAL);
    if (r.message) setMsg({ ok: true, text: r.message });
  });
  const save = () => start(async () => {
    const r = await saveWeek({ day: localDay(), title, claim, skills: skills.split(",").map((s) => s.trim()).filter(Boolean), metrics, promo: promo.split("\n"), notes, cleared,
      seal: { sealed: seal.sealed, releaseOn: seal.releaseOn || null, outline: seal.outline, exportControlled: seal.exportControlled } });
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok && r.data) setSaved(r.data.id);
  });
  const ask = () => start(async () => {
    if (!saved) return;
    const r = await askSignature(saved, email, rel);
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) setAsked(email);
  });

  if (asked) {
    return (
      <div className="panel-raised mt-6 rounded-xl p-6">
        <CheckCircle2 className="size-6 text-emerald-600" />
        <h2 className="mt-3 text-lg font-medium text-text">Logged and asked</h2>
        <p className="mt-1.5 text-sm text-muted">We emailed {asked}. It takes them about 5 seconds and no account. You&apos;ll see it on your record when they sign.</p>
        <div className="mt-5 flex gap-2"><Button href="/work/record">See my record</Button><Button variant="outline" onClick={() => location.reload()}>Log another</Button></div>
      </div>
    );
  }

  return (
    <div className="mt-6 flex flex-col gap-6">
      {!d && (
        <div className="panel-raised rounded-xl p-5">
          <Field label={`What did you get done this week${first ? `, ${first}` : ""}?`} hint="Paste notes, a test report summary, tickets or commit messages, or just say it. Your files never leave your computer: only these words are sent.">
            <textarea className={areaCls} rows={6} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={6000}
              placeholder={EXAMPLES[stage ?? "engineer"] ?? EXAMPLES.engineer} />
          </Field>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button onClick={draft} disabled={pending || notes.trim().length < 15}><Sparkles className="size-4" /> {pending ? "Drafting…" : "Draft it with Torch"}</Button>
            <button type="button" className="text-sm text-muted underline-offset-4 hover:underline" onClick={() => setNotes(EXAMPLES[stage ?? "engineer"] ?? EXAMPLES.engineer)}>Use an example</button>
          </div>
        </div>
      )}

      {d && !saved && (
        <>
          <section className="panel-raised rounded-xl p-5">
            <div className="flex items-center gap-2 text-sm font-medium text-text"><Lock className="size-4 text-muted" /> A. Your promotion entry <span className="font-normal text-faint">· private, only you</span></div>
            <p className="mt-1 text-xs text-faint">For your review, retro or résumé. Names and details can stay here.</p>
            <textarea className={cn(areaCls, "mt-3")} rows={5} value={promo} onChange={(e) => setPromo(e.target.value)} aria-label="Promotion entry, one bullet per line" />
          </section>

          <section className="panel-raised rounded-xl p-5">
            <div className="flex items-center gap-2 text-sm font-medium text-text"><Globe2 className="size-4 text-muted" /> B. Your public claim <span className="font-normal text-faint">· what gets signed and shared</span></div>
            <p className="mt-1 text-xs text-faint">The outcome and the numbers. No product or program names, customers, part numbers, code or links.</p>
            <div className="mt-3 flex flex-col gap-3">
              <Field label="Claim" count={claim.length} max={CLAIM_MAX}>
                <textarea className={areaCls} rows={3} value={claim} maxLength={CLAIM_MAX} onChange={(e) => { setClaim(e.target.value); setCleared(false); }} aria-invalid={blocked} />
              </Field>
              <LeakList claim={claim} notes={notes} />
              {warned && !blocked && (
                <label className="flex items-start gap-2 text-sm text-text-2">
                  <input type="checkbox" className="mt-1" checked={cleared} onChange={(e) => setCleared(e.target.checked)} />
                  These words are public or cleared to share.
                </label>
              )}
              <Field label="Skills" hint="Comma separated, public names only.">
                <input className={inputCls} value={skills} onChange={(e) => setSkills(e.target.value)} />
              </Field>
              {metrics.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {metrics.map((m, i) => (
                    <span key={i} className="rounded-md border border-line bg-surface px-2 py-1 text-xs text-text-2">{m.label} <b className="font-mono">{m.change}</b>
                      <button type="button" aria-label={`Remove ${m.label}`} className="ml-1.5 text-faint hover:text-text" onClick={() => setMetrics(metrics.filter((_, j) => j !== i))}>×</button>
                    </span>
                  ))}
                </div>
              )}
              <Field label="Title" hint="Private, for your own list.">
                <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
              </Field>
              <SealPicker value={seal} onChange={setSeal} skills={skills.split(",").map((x) => x.trim())} />
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={save} disabled={pending || blocked || (warned && !cleared) || claim.trim().length < 10 || (seal.sealed && seal.outline.trim().length < 8)}>{pending ? "Saving…" : "Save to my record"}</Button>
            <Button variant="ghost" onClick={() => { setD(null); setMsg(null); }}>Start over</Button>
            <span className="text-xs text-faint">{d.by === "torch" ? "Drafted by Torch. You approve every word." : "Your own words, tidied. You approve every word."}</span>
          </div>
        </>
      )}

      {saved && (
        <section className="panel-raised rounded-xl p-5">
          <div className="flex items-center gap-2 text-sm font-medium text-text"><CheckCircle2 className="size-4 text-emerald-600" /> Saved. Now ask someone who saw it to sign.</div>
          <blockquote className="mt-3 rounded-lg border-l-2 border-[var(--accent)] bg-surface px-3 py-2 text-sm text-text">{claim}</blockquote>
          {seal.sealed && <p className="mt-2 text-xs text-muted">They&apos;ll see the full claim to sign it, and that it stays sealed{seal.exportControlled ? " until you release it" : seal.releaseOn ? ` until ${seal.releaseOn}` : " until you release it"}. Companies see only: &ldquo;{seal.outline}&rdquo;.</p>}
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
            <Field label="Their work or school email" hint="Gmail and other personal inboxes can't sign. They need no account.">
              <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="priya@yourcompany.com" />
            </Field>
            <Field label="They are your">
              <select className={inputCls} value={rel} onChange={(e) => setRel(e.target.value)}>
                <option value="manager">Manager or lead</option><option value="mentor">Mentor</option><option value="professor">Professor</option><option value="pi">PI</option><option value="other">Teammate</option>
              </select>
            </Field>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={ask} disabled={pending || !email.includes("@")}>{pending ? "Sending…" : "Ask them to sign"}</Button>
            <Button variant="ghost" href="/work/record">Later</Button>
          </div>
        </section>
      )}

      {msg && <p role="status" className={cn("text-sm", msg.ok ? "text-muted" : "text-danger")}>{msg.text}</p>}
      {!d && <p className="text-xs text-faint">Prefer your assistant? Connect Brazework to Claude, ChatGPT or Cursor in <Link href="/settings" className="underline underline-offset-4">settings</Link> and say &quot;log my week&quot;.</p>}
    </div>
  );
}
