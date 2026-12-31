"use client";
import { BadgeCheck, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button, Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { askChanges, signClaim } from "@/app/(work)/actions";
import type { ClaimPreview } from "./page";

export const SAFE_HARBOR =
  "I confirm that this high-level summary accurately reflects work I saw performed, and that it contains no proprietary, classified, export-controlled or confidential company information. This confirms a fact about technical work; it is not a reference or an endorsement on behalf of my employer.";

export function SignForm({ token, p }: { token: string; p: ClaimPreview }) {
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [ok, setOk] = useState(false);
  const [changes, setChanges] = useState(false);
  const [note, setNote] = useState("");
  const [done, setDone] = useState<null | { kind: "signed"; hash: string; at: string; domain: string } | { kind: "changes" }>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const domain = p.email.split("@")[1] ?? "";
  const who = p.first || "They";

  const sign = () => start(async () => {
    setErr("");
    const r = await signClaim(token, name, title, ok);
    if (!r.ok) { setErr(r.message); return; }
    setDone({ kind: "signed", hash: r.data?.hash ?? "", at: r.data?.signedAt ?? "", domain: r.data?.domain || domain });
  });
  const send = () => start(async () => {
    setErr("");
    const r = await askChanges(token, note);
    if (!r.ok) { setErr(r.message); return; }
    setDone({ kind: "changes" });
  });

  if (done?.kind === "changes") {
    return <div className="panel-raised rounded-2xl p-7"><h1 className="text-xl font-medium text-text">Sent</h1><p className="mt-2 text-sm text-muted">{who} gets your note. Nothing was signed.</p></div>;
  }
  if (done?.kind === "signed") {
    return (
      <div className="flex flex-col gap-4">
        <div className="panel-raised rounded-2xl p-7">
          <BadgeCheck className="size-7 text-emerald-600" />
          <h1 className="mt-3 text-xl font-medium text-text">Signed. Thank you.</h1>
          <p className="mt-2 text-sm text-muted">{p.member} now has this claim signed by you, from your @{done.domain} address.</p>
          <dl className="mt-5 grid gap-2 rounded-lg bg-surface-2 p-3 text-xs">
            <div><dt className="text-faint">Signed</dt><dd className="text-text-2">{done.at ? new Date(done.at).toLocaleString() : "Just now"}</dd></div>
            <div><dt className="text-faint">Tamper check (HMAC-SHA256)</dt><dd className="break-all font-mono text-text-2">{done.hash || "Not issued: personal addresses can't attest."}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-faint">If the claim is ever edited, this check stops matching and your signature no longer counts. Changed your mind later? Reply to the email and we&apos;ll revoke it.</p>
        </div>
        <Link href="/companies" className="rounded-2xl border border-line bg-surface px-5 py-4 text-sm text-text-2 transition hover:border-line-strong">
          Hiring engineers like {who}? <span className="text-text underline underline-offset-4">Search engineers whose work is signed</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="panel-raised rounded-2xl p-7">
      <p className="text-sm text-muted">{p.member} asked you to confirm</p>
      <blockquote className="mt-3 rounded-lg border-l-2 border-[var(--accent)] bg-surface px-4 py-3 text-[17px] leading-relaxed text-text">{p.claim}</blockquote>
      {p.seal?.on && (
        <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-xs leading-relaxed text-text-2">
          <b className="font-medium text-text">This stays sealed{p.seal.release_on ? ` until ${new Date(`${p.seal.release_on}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` : " until it's cleared"}.</b> Until then companies see only &ldquo;{p.seal.outline}&rdquo;, the skills and your role, not these words or your company.
        </p>
      )}
      {(p.metrics.length > 0 || p.skills.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {p.metrics.map((m, i) => <span key={i} className="rounded-md bg-surface-2 px-2 py-0.5 text-xs text-text-2">{m.label} <b className="font-mono">{m.change}</b></span>)}
          {p.skills.map((s) => <span key={s} className="rounded-md border border-line px-2 py-0.5 text-xs text-muted">{s}</span>)}
        </div>
      )}

      {!changes ? (
        <div className="mt-6 flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Your name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>
            <Field label="Your title" optional><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Engineering Manager" /></Field>
          </div>
          <label className="flex items-start gap-3 rounded-lg border border-line bg-surface px-3 py-3">
            <input type="checkbox" className="mt-1" checked={ok} onChange={(e) => setOk(e.target.checked)} />
            <span className="text-xs leading-relaxed text-text-2"><span className="flex items-center gap-1.5 font-medium text-text"><ShieldCheck className="size-3.5" /> Safe Harbor confirmation</span>{SAFE_HARBOR}</span>
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={sign} disabled={pending || !ok || name.trim().length < 2}>{pending ? "Signing…" : "Confirm & sign"}</Button>
            <button type="button" className="text-sm text-muted underline-offset-4 hover:underline" onClick={() => setChanges(true)}>Ask for changes or decline</button>
          </div>
          <p className="text-xs text-faint">Signing from {p.email}. No account, nothing else to do.</p>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-3">
          <Field label="A note for them" optional hint="One line, only they see it. Leave it empty to just decline." count={note.length} max={200}>
            <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder='Say "a spacecraft component", not the program name.' />
          </Field>
          <div className="flex gap-2"><Button onClick={send} disabled={pending}>Send</Button><Button variant="ghost" onClick={() => setChanges(false)}>Back</Button></div>
        </div>
      )}
      {err && <p role="alert" className={cn("mt-3 text-sm text-danger")}>{err}</p>}
    </div>
  );
}
