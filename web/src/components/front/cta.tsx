// How every page around the homepage ends (2026-12-28): the homepage's finale, one line over the glowing
// horizon of a brazed joint, with one thing to do (home.css .bw-finale).
const SPARKS = [[12, 10, 6.4, 0.6], [29, -12, 7, 2.8], [47, 12, 6, 1.4], [63, -10, 6.8, 3.9], [81, 8, 6.2, 0.2]];

export function Cta({ title, body, children }: { title: React.ReactNode; body?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id="start" aria-labelledby="start-h" data-tone="ink" className="bw-ink bw-finale relative isolate overflow-hidden">
      <div aria-hidden="true" className="bw-horizon" />
      {SPARKS.map(([x, dx, d, delay], i) => (
        <span key={i} aria-hidden="true" className="forge-spark" style={{ left: `${x}%`, "--dx": `${dx}px`, animationDuration: `${d}s`, animationDelay: `${delay}s` } as React.CSSProperties} />
      ))}
      <div className="relative mx-auto flex max-w-4xl flex-col items-center px-5 pt-28 pb-48 text-center sm:px-6 md:pt-36 md:pb-60">
        <h2 id="start-h" className="bw-display max-w-[16ch] text-[clamp(2.6rem,6vw,5rem)]">{title}</h2>
        {body && <p className="mt-6 max-w-[34rem] text-[18px] leading-relaxed text-pretty text-white/70">{body}</p>}
        <div className="mt-9 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center">{children}</div>
      </div>
    </section>
  );
}
