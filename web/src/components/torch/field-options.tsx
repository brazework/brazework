import { FIELD_GROUPS } from "@/lib/torch/rules";

// Every field Torch takes, grouped, for a <select>.
export function FieldOptions() {
  return <><option value="" disabled>Pick one</option>{FIELD_GROUPS.map((g) => <optgroup key={g.name} label={g.name}>{g.fields.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</optgroup>)}</>;
}
