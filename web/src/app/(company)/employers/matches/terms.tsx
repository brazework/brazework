"use client";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { dollars, type HireTerms } from "@/lib/hire-terms";
import { agreeHireTerms } from "@/lib/matching-actions";

/** Before the first introduction: what a hire costs, agreed once for the whole company. Nothing is charged here. */
export function AgreeTerms({ terms, company, asked }: { terms: HireTerms; company: string; /** They pressed Ask, so the page takes them here, to the amounts and not the box below them. */ asked: boolean }) {
  const router = useRouter(), [role, setRole] = useState(""), [yes, setYes] = useState(false), [msg, setMsg] = useState(""), [busy, go] = useTransition();
  useEffect(() => { if (asked) document.getElementById("terms-h")?.focus(); }, [asked]);
  const agree = () => go(async () => { const r = await agreeHireTerms(role, terms.fee_first, terms.fee_experienced); setMsg(r.message); if (r.ok) router.refresh(); });
  return (
    <form id="terms" className="mt-terms" aria-labelledby="terms-h" onSubmit={(e) => { e.preventDefault(); agree(); }}>
      <div>
        <h3 id="terms-h" tabIndex={-1}>Agree the fee once, then ask anyone</h3>
        <dl><div><dt>Internship or first job</dt><dd>{dollars(terms.fee_first)}</dd></div><div><dt>More experience</dt><dd>{dollars(terms.fee_experienced)}</dd></div></dl>
        <p>Only when you hire someone you met here.</p>
      </div>
      <ul>{terms.lines.map((l) => <li key={l}>{l}</li>)}</ul>
      <div>
        <label>Your role at {company}<input id="terms-role" value={role} onChange={(e) => setRole(e.target.value)} required minLength={2} maxLength={80} placeholder="Head of platform" /></label>
        <label className="mt-yes"><input type="checkbox" checked={yes} onChange={(e) => setYes(e.target.checked)} required /><span>I can agree to this for {company}.</span></label>
        {msg && <p role="alert" className="text-[max(13px,0.875rem)] text-danger">{msg}</p>}
        <button type="submit" className="btn-ink" disabled={busy}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />} Agree</button>
      </div>
    </form>
  );
}
