// The top of every page around the landing page (2026-12-03): the landing hero's manner, said once
// and centred on paper over the copper glow, so each page opens the way the home page does and the
// site reads as one. `kicker` names the page in a few plain words (who it's for); the buttons and a
// note go under the lead.
export function PageHero({ id = "top", hid, kicker, title, lead, actions, note, children }: {
  id?: string;
  hid: string;
  kicker?: React.ReactNode;
  title: React.ReactNode;
  lead?: React.ReactNode;
  actions?: React.ReactNode;
  note?: React.ReactNode;
  /** Anything that belongs to the hero under its words (a card, a row of steps). */
  children?: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={hid} className="bw-hero bw-page-hero relative isolate">
      <div className="bw-hero-glow" aria-hidden="true" />
      <div className="relative mx-auto flex w-full max-w-4xl flex-col items-center px-5 pt-[calc(env(safe-area-inset-top)+8rem)] pb-16 text-center sm:px-6 md:pt-44 md:pb-24">
        {kicker && <p className="bw-rise text-[14px] text-[var(--bw-muted)]">{kicker}</p>}
        <h1 id={hid} className="bw-display bw-rise mt-4 max-w-[16ch] text-[clamp(2.6rem,6.6vw,5.25rem)]">{title}</h1>
        {lead && <p className="bw-rise mt-6 max-w-[38rem] text-[clamp(1.05rem,1.5vw,1.2rem)] leading-relaxed text-[var(--bw-muted)]" style={{ "--i": 1 } as React.CSSProperties}>{lead}</p>}
        {actions && <div className="bw-rise mt-9 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center" style={{ "--i": 2 } as React.CSSProperties}>{actions}</div>}
        {note && <p className="bw-rise mt-4 max-w-[34rem] text-[13.5px] text-[var(--bw-faint)]" style={{ "--i": 2 } as React.CSSProperties}>{note}</p>}
      </div>
      {children}
    </section>
  );
}
