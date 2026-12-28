import { FIELD_GROUPS, type Field } from "@/lib/torch/rules";
import { FIELD_ASKS } from "./cases";

// A question for every kind of work: five set large, the rest folded under them in a table.
const BIG: [string, keyof typeof FIELD_ASKS][] = [["Chemist", "chemistry"], ["Mechanical engineer", "mechanical"], ["Security engineer", "security"], ["Environmental scientist", "environment"], ["Technician", "technician"]];

export function FieldAsks() {
  return (
    <>
      <dl className="qs">{BIG.map(([who, f]) => <div key={f}><dt>{who}</dt><dd>{FIELD_ASKS[f]}</dd></div>)}</dl>
      <details className="fp-more">
        <summary>See a question for all {Object.keys(FIELD_ASKS).length} fields</summary>
        <table className="fp-fields is-groups mt-8">
          <thead><tr><th scope="col"><span className="sr-only">Area</span></th><th scope="col">Your field</th><th scope="col">What Torch might ask</th></tr></thead>
          {FIELD_GROUPS.map((g) => ({ ...g, rows: g.fields.flatMap((f) => { const ask = (FIELD_ASKS as Partial<Record<Field, string>>)[f.id]; return ask ? [{ ...f, ask }] : []; }) })).filter((g) => g.rows.length).map((g) => (
            <tbody key={g.name}>
              {g.rows.map((f, i) => <tr key={f.id}>{i === 0 && <th scope="rowgroup" rowSpan={g.rows.length}>{g.name}</th>}<th scope="row">{f.label}</th><td>{f.ask}</td></tr>)}
            </tbody>
          ))}
        </table>
      </details>
    </>
  );
}
