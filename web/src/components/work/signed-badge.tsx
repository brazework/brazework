import { BadgeCheck, ShieldAlert } from "lucide-react";

// A signature on a claim (Linear BRA-150), as anyone who may see it sees it: who signed, from which
// domain, when, and whether the tamper check still holds. Opens to show the check itself. Says
// "Signed by a person, verified @domain", never "verified by the company": one person signed.

export type Signer = { name: string; title: string; domain: string; kind?: string; signed_at: string; hash: string; valid: boolean };

const day = (s: string) => new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function SignedBadge({ s }: { s: Signer }) {
  return (
    <details className="group mt-3 rounded-lg border border-line bg-surface/60 text-sm open:bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2">
        {s.valid ? <BadgeCheck className="size-4 text-emerald-600" /> : <ShieldAlert className="size-4 text-amber-600" />}
        <span className="text-text">Signed by {s.name}{s.title ? `, ${s.title}` : ""}</span>
        <span className="text-muted">· @{s.domain}{s.kind === "work" ? " (company not verified)" : ""}</span>
        <span className="ml-auto text-xs text-faint">{day(s.signed_at)}</span>
      </summary>
      <div className="border-t border-line px-3 py-2.5 text-xs text-muted">
        <p className={s.valid ? "text-emerald-700" : "text-amber-700"}>
          {s.valid ? "Tamper check: valid. These are the exact words they signed." : "Tamper check: changed since signing. This signature no longer counts."}
        </p>
        <p className="mt-1.5 break-all font-mono text-[11px] text-faint">HMAC-SHA256 {s.hash}</p>
        <p className="mt-1.5">Signed from a link sent to their @{s.domain} address, with the Safe Harbor confirmation. A fact they saw, not a reference.</p>
      </div>
    </details>
  );
}
