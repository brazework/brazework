"use client";
import { useState } from "react";
import { FIELD_GROUPS, type Field } from "@/lib/torch/rules";
import { FIELD_ASKS } from "./cases";

// A question for every kind of work: pick a field and read what Torch might ask, on one card. Every field the
// product takes is here (cases.ts FIELD_ASKS is typed to them).
const ASKS = FIELD_ASKS as Partial<Record<Field, string>>;
const GROUPS = FIELD_GROUPS.map((g) => ({ name: g.name, fields: g.fields.filter((f) => ASKS[f.id]) })).filter((g) => g.fields.length);

export function FieldAsks() {
  const [on, setOn] = useState<Field>("mechanical");
  const label = GROUPS.flatMap((g) => g.fields).find((f) => f.id === on)?.label;
  return (
    <div className="fa">
      <div>
        {GROUPS.map((g) => (
          <div key={g.name} role="group" aria-label={g.name} className="fa-group">
            <p className="text-[14px] text-[var(--bw-muted)]">{g.name}</p>
            <div className="bw-chips mt-2">{g.fields.map((f) => <button key={f.id} type="button" className="bw-chip" aria-pressed={f.id === on} onClick={() => setOn(f.id)}>{f.label}</button>)}</div>
          </div>
        ))}
      </div>
      <figure className="fa-show" aria-live="polite">
        <div key={on} className="bw-record">
          <p className="text-[13.5px] text-[var(--bw-muted)]"><span className="font-medium text-[var(--accent-bw)]">Torch might ask</span> someone in {label?.toLowerCase()}</p>
          <blockquote className="fa-ask">{ASKS[on]}</blockquote>
          <figcaption className="mt-6 border-t border-[var(--bw-hair)] pt-4 text-[14.5px] leading-relaxed text-[var(--bw-muted)]">The real question comes from the work your candidate shows.</figcaption>
        </div>
      </figure>
    </div>
  );
}
