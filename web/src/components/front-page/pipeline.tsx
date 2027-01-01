// A deploy before and after, for work with no photo (front-page/example.ts KINDS): the same steps, drawn to the same scale.
// The times are the example's own, 40 minutes and 6.
const BEFORE = [["build", 9], ["test", 25], ["ship", 6]] as const, AFTER = [["build", 2], ["test", 2], ["ship", 2]] as const;

function Run({ when, total, steps }: { when: string; total: string; steps: readonly (readonly [string, number])[] }) {
  return <div className="pl-run"><p><span>{when}</span><b>{total}</b></p><div className="pl-bar" aria-hidden="true">{steps.map(([s, m]) => <i key={s} data-step={s} style={{ width: `${(m / 40) * 100}%` }}>{m > 5 ? s : ""}</i>)}</div></div>;
}

export function Pipeline() {
  return <div className="pl" role="img" aria-label="Deploy time before, 40 minutes, and after, 6 minutes"><Run when="Before" total="40 min" steps={BEFORE} /><Run when="After" total="6 min" steps={AFTER} /></div>;
}
