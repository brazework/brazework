"use client";
import { Globe2, Lock, ShieldAlert } from "lucide-react";
import { Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";

// "When can this be shown?" (sign now, show later; Linear BRA-150). Now, or sealed: signed today, kept
// private until a date or until the engineer releases it. Companies meanwhile see only the outline, the
// skills, the year and the signer's role. Export-controlled work (ITAR/EAR) never opens by date.

export type SealState = { sealed: boolean; releaseOn: string; outline: string; exportControlled: boolean };
export const NO_SEAL: SealState = { sealed: false, releaseOn: "", outline: "", exportControlled: false };

const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };
const inYears = (n: number) => { const d = new Date(); d.setFullYear(d.getFullYear() + n); return d.toISOString().slice(0, 10); };

export function outlineFor(skills: string[]): string {
  const s = skills.filter(Boolean).slice(0, 2).join(" and ");
  return s ? `Confidential project: ${s}` : "Confidential project";
}

export function SealPicker({ value, onChange, skills }: { value: SealState; onChange: (v: SealState) => void; skills: string[] }) {
  const set = (p: Partial<SealState>) => onChange({ ...value, ...p });
  const choice = (sealed: boolean, Icon: typeof Lock, title: string, body: string) => (
    <label className={cn("flex cursor-pointer gap-3 rounded-lg border p-3 text-sm transition",
      value.sealed === sealed ? "border-text/60 bg-surface ring-1 ring-text/10" : "border-line hover:border-line-strong")}>
      <input type="radio" name="when" className="mt-1" checked={value.sealed === sealed}
        onChange={() => set(sealed ? { sealed, outline: value.outline || outlineFor(skills) } : { sealed })} />
      <span><span className="flex items-center gap-1.5 font-medium text-text"><Icon className="size-4 text-muted" aria-hidden="true" /> {title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted">{body}</span></span>
    </label>
  );
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-medium text-text">When can this be shown?</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {choice(false, Globe2, "Now", "It's cleared to share. Companies and your links show the claim once it's signed.")}
        {choice(true, Lock, "Sign now, show later", "Can't talk about it yet? Get it signed while it's fresh; it stays sealed until it's cleared.")}
      </div>
      {value.sealed && (
        <div className="flex flex-col gap-3 rounded-lg bg-surface-2/60 p-3">
          <Field label="What companies see meanwhile" count={value.outline.length} max={120} hint="A generic line: no product, program, customer or company names.">
            <input className={inputCls} value={value.outline} maxLength={120} onChange={(e) => set({ outline: e.target.value })} />
          </Field>
          <label className="flex items-start gap-2 text-sm text-text-2">
            <input type="checkbox" className="mt-1" checked={value.exportControlled}
              onChange={(e) => set({ exportControlled: e.target.checked, releaseOn: e.target.checked ? "" : value.releaseOn })} />
            <span>It&apos;s export-controlled (ITAR/EAR) or classified work
              <span className="block text-xs text-muted">It never opens by date. You release it by hand, once your security or export office clears it.</span></span>
          </label>
          {value.exportControlled ? (
            <p className="flex items-start gap-1.5 text-xs text-amber-700"><ShieldAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
              Keep even the sealed claim at the level of skills and results: no program, platform, specifications or test data. Brazework is not an export review.</p>
          ) : (
            <Field label="Opens on" hint="Leave empty to release it yourself, for example after launch.">
              <input type="date" className={inputCls} value={value.releaseOn} min={tomorrow()} max={inYears(2)} onChange={(e) => set({ releaseOn: e.target.value })} />
            </Field>
          )}
        </div>
      )}
    </fieldset>
  );
}
