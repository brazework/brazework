// A section's head on Home (depth pass 2026-11-30): an 18px title (docs/design/app.md's section size),
// led by the same small copper bead as the line above "Welcome back" (home-band.tsx), so Home's sections
// read as one set between the page title and the cards. The bead is the brand's mark, never a status.
export function SectionHead({ id, title, note, action }: { id: string; title: string; note?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 px-1">
      <div className="min-w-0">
        <h2 id={id} className="flex items-center gap-2 text-lg leading-tight font-semibold tracking-[-0.015em]">
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-[var(--brand)]" />
          {title}
        </h2>
        {note && <p className="mt-1 text-[13px] text-muted">{note}</p>}
      </div>
      {action}
    </div>
  );
}
