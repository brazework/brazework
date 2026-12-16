"use client";
import { Lock, Pencil, Send, Unlock } from "lucide-react";
import { useState, useTransition } from "react";
import { SignedBadge, type Signer } from "@/components/work/signed-badge";
import { Button, Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { findLeaks } from "@/lib/leak-check";
import { CLAIM_MAX, type Metric } from "@/lib/weekly-drafts";
import { NO_SEAL, SealPicker, outlineFor, type SealState } from "@/components/work/seal-picker";
import { askSignature, saveClaim, sealClaim } from "../../actions";
import { LeakList, areaCls } from "../week-composer";

export type RecordRow = {
  id: string; title: string; claim: string; skills: string[]; metrics: Metric[]; on_dossier: boolean; achieved_on: string;
  status: "draft" | "pending_signature" | "verified" | "invalidated" | "disputed";
  promo: string | null; seal?: { on: boolean; release_on: string | null; outline: string; export_controlled: boolean } | null; signer: Signer | null; asked: { email: string; expires_at: string } | null; change_note: string | null;
};

const STATUS: Record<RecordRow["status"], { label: string; cls: string }> = {
  verified: { label: "Signed", cls: "bg-emerald-500/10 text-emerald-700" },
  pending_signature: { label: "Waiting for a signature", cls: "bg-sky-500/10 text-sky-700" },
  draft: { label: "Draft", cls: "bg-surface-2 text-muted" },
  invalidated: { label: "Edited: signature voided", cls: "bg-amber-500/10 text-amber-700" },
  disputed: { label: "Changes asked", cls: "bg-amber-500/10 text-amber-700" },
};

export function RecordItem({ r }: { r: RecordRow }) {
  const [editing, setEditing] = useState(false);
  const [claim, setClaim] = useState(r.claim);
  const [skills, setSkills] = useState(r.skills.join(", "));
  const [cleared, setCleared] = useState(false);
  const [asking, setAsking] = useState(false);
  const [email, setEmail] = useState("");
  const [rel, setRel] = useState("manager");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sealing, setSealing] = useState(false);
  const [seal, setSeal] = useState<SealState>(r.seal?.on ? { sealed: true, releaseOn: r.seal.release_on ?? "", outline: r.seal.outline, exportControlled: r.seal.export_controlled } : NO_SEAL);
  const [pending, start] = useTransition();
  const sealedNow = !!r.seal?.on;
  const s = STATUS[r.status];
  const leaks = findLeaks(claim);
  const blocked = leaks.some((l) => l.level === "block");
  const signed = r.status === "verified";

  const save = () => start(async () => {
    if (signed && !confirm("Editing a signed claim voids the signature. You'll need to ask them to sign the new words. Edit anyway?")) return;
    const res = await saveClaim(r.id, claim, skills.split(",").map((x) => x.trim()).filter(Boolean), r.on_dossier, cleared);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) setEditing(false);
  });
  const applySeal = () => start(async () => {
    const res = await sealClaim(r.id, { sealed: seal.sealed, releaseOn: seal.releaseOn || null, outline: seal.outline, exportControlled: seal.exportControlled });
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) setSealing(false);
  });
  const release = () => start(async () => {
    const ec = !!r.seal?.export_controlled;
    if (ec && !confirm("This is marked export-controlled. Has your security or export office cleared it to share?")) return;
    const res = await sealClaim(r.id, { sealed: false, releaseOn: null, outline: "", exportControlled: false }, ec);
    setMsg({ ok: res.ok, text: res.message });
  });
  const ask = () => start(async () => {
    const res = await askSignature(r.id, email, rel);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) setAsking(false);
  });

  return (
    <article className="panel-raised rounded-xl p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", s.cls)}>{s.label}</span>
        {sealedNow && <span className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 text-xs font-medium text-text-2"><Lock className="size-3" /> {r.seal?.release_on ? `Sealed until ${new Date(`${r.seal.release_on}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` : "Sealed until you release it"}</span>}
        <span className="text-xs text-faint">{new Date(r.achieved_on).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}</span>
        <span className="ml-auto truncate text-xs text-faint" title="Private title">{r.title}</span>
      </div>

      {!editing ? (
        <>
          <p className="mt-3 text-[15px] leading-relaxed text-text">{r.claim}</p>
          {(r.skills.length > 0 || r.metrics.length > 0) && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {r.metrics.map((m, i) => <span key={`m${i}`} className="rounded-md bg-surface-2 px-2 py-0.5 text-xs text-text-2">{m.label} <b className="font-mono">{m.change}</b></span>)}
              {r.skills.map((x) => <span key={x} className="rounded-md border border-line px-2 py-0.5 text-xs text-muted">{x}</span>)}
            </div>
          )}
        </>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          {signed && <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-800">Editing a signed claim voids your signer&apos;s signature and needs a new one.</p>}
          <Field label="Public claim" count={claim.length} max={CLAIM_MAX}>
            <textarea className={areaCls} rows={3} maxLength={CLAIM_MAX} value={claim} onChange={(e) => { setClaim(e.target.value); setCleared(false); }} />
          </Field>
          <LeakList claim={claim} notes="" />
          {leaks.length > 0 && !blocked && <label className="flex gap-2 text-sm text-text-2"><input type="checkbox" checked={cleared} onChange={(e) => setCleared(e.target.checked)} /> These words are public or cleared to share.</label>}
          <Field label="Skills"><input className={inputCls} value={skills} onChange={(e) => setSkills(e.target.value)} /></Field>
          <div className="flex gap-2">
            <Button size="md" onClick={save} disabled={pending || blocked || (leaks.length > 0 && !cleared)}>{signed ? "Save and void signature" : "Save"}</Button>
            <Button variant="ghost" onClick={() => { setEditing(false); setClaim(r.claim); }}>Cancel</Button>
          </div>
        </div>
      )}

      {sealedNow && !editing && <p className="mt-2 text-xs text-muted">Companies and your links see only: &ldquo;{r.seal?.outline}&rdquo;, your skills and the year.</p>}
      {r.signer && <SignedBadge s={r.signer} />}
      {r.asked && <p className="mt-3 text-xs text-muted">Asked {r.asked.email}; the link is open until {new Date(r.asked.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.</p>}
      {r.change_note && <p className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-900">Your signer asked for changes: “{r.change_note}” Edit the claim, then ask again.</p>}

      {r.promo && (
        <details className="mt-3 text-sm">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs text-muted"><Lock className="size-3.5" /> Promotion entry (private)</summary>
          <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-surface-2 px-3 py-2 font-sans text-sm text-text-2">{r.promo}</pre>
        </details>
      )}

      {asking && (
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <Field label="Their work or school email"><input className={cn(inputCls, "min-w-64")} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="lead@yourcompany.com" /></Field>
          <Field label="They are your">
            <select className={inputCls} value={rel} onChange={(e) => setRel(e.target.value)}>
              <option value="manager">Manager or lead</option><option value="mentor">Mentor</option><option value="professor">Professor</option><option value="pi">PI</option><option value="other">Teammate</option>
            </select>
          </Field>
          <Button onClick={ask} disabled={pending || !email.includes("@")}>Send</Button>
          <Button variant="ghost" onClick={() => setAsking(false)}>Cancel</Button>
        </div>
      )}

      {sealing && (
        <div className="mt-4 flex flex-col gap-3">
          <SealPicker value={seal} onChange={setSeal} skills={r.skills} />
          <div className="flex gap-2">
            <Button size="md" onClick={applySeal} disabled={pending || (seal.sealed && seal.outline.trim().length < 8)}>{seal.sealed ? "Seal it" : "Show it now"}</Button>
            <Button variant="ghost" onClick={() => setSealing(false)}>Cancel</Button>
          </div>
        </div>
      )}

      {!editing && !asking && !sealing && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" size="md" onClick={() => setEditing(true)}><Pencil className="size-3.5" /> Edit claim</Button>
          {sealedNow
            ? <Button variant="outline" size="md" onClick={release} disabled={pending}><Unlock className="size-3.5" /> Release now</Button>
            : <Button variant="outline" size="md" onClick={() => { setSeal({ ...NO_SEAL, sealed: true, outline: seal.outline || outlineFor(r.skills) }); setSealing(true); }}><Lock className="size-3.5" /> Seal until cleared</Button>}
          {(r.status === "draft" || r.status === "invalidated" || r.status === "disputed") && <Button size="md" onClick={() => setAsking(true)}><Send className="size-3.5" /> Ask someone to sign</Button>}
        </div>
      )}
      {msg && <p role="status" className={cn("mt-3 text-sm", msg.ok ? "text-muted" : "text-danger")}>{msg.text}</p>}
    </article>
  );
}
