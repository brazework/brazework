"use client";
import { useState, useTransition } from "react";
import { Button, Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { saveWorkProfile } from "../../actions";

export function WorkSettings(p: { stage: string; domain: string; openToWork: boolean; stealth: boolean }) {
  const [stage, setStage] = useState(p.stage || "engineer");
  const [domain, setDomain] = useState(p.domain);
  const [searchable, setSearchable] = useState(p.openToWork && !p.stealth);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const save = () => start(async () => {
    const r = await saveWorkProfile(stage, domain, searchable, !searchable);
    setMsg({ ok: r.ok, text: r.message });
  });
  return (
    <section className="panel-raised mt-6 flex flex-col gap-5 rounded-xl p-5">
      <Field label="Where you are">
        <select className={inputCls} value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="student">Student</option><option value="intern">Intern or co-op</option><option value="engineer">Working engineer</option><option value="hiring">Hiring</option>
        </select>
      </Field>
      <Field label="Your current employer's domain" optional hint="Used only to hide you from them. Companies at this domain never see you in search.">
        <input className={inputCls} value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="acme.com" />
      </Field>
      <label className="flex items-start gap-3 rounded-lg border border-line bg-surface px-3 py-3">
        <input type="checkbox" className="mt-1" checked={searchable} onChange={(e) => setSearchable(e.target.checked)} />
        <span>
          <span className="block text-sm font-medium text-text">Open to work: let verified companies find me</span>
          <span className="block text-xs text-muted">They see your signed claims, never your private entries, and never if they&apos;re your current employer. Off means stealth: only people you send a link can see anything.</span>
        </span>
      </label>
      <div><Button onClick={save} disabled={pending}>Save</Button></div>
      {msg && <p role="status" className={cn("text-sm", msg.ok ? "text-muted" : "text-danger")}>{msg.text}</p>}
    </section>
  );
}
