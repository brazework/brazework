// The forge band every marketing page opens on (BRA-96; shared 2026-12-28): the homepage's dark band, heat,
// sparks and weld seam (globals.css .forge-band). Dark in both themes; the bar turns light over it.
// Sparks off the band: left %, drift px, seconds to rise, delay (as components/app/page-hero.tsx).
const SPARKS = [[7, 12, 6.2, 0.4], [18, -10, 7, 2.4], [31, 14, 5.8, 1.1], [44, -14, 6.6, 3.6], [58, 10, 6, 0.9], [71, -12, 7.2, 2.2], [83, 9, 6.4, 4.1], [94, -8, 5.9, 1.7]];

export function Forge({ children }: { children: React.ReactNode }) {
  return (
    <div data-tone="ink" className="bw-forge forge-band relative isolate mx-2 mt-2 overflow-hidden rounded-[1.75rem] sm:mx-3 sm:mt-3 sm:rounded-[2.25rem]">
      <div aria-hidden="true" className="forge-heat" />
      {SPARKS.map(([x, dx, d, delay], i) => (
        <span key={i} aria-hidden="true" className="forge-spark" style={{ left: `${x}%`, "--dx": `${dx}px`, animationDuration: `${d}s`, animationDelay: `${delay}s` } as React.CSSProperties} />
      ))}
      {children}
    </div>
  );
}
