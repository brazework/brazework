import { Fire } from "@/components/front/fire";

// How every page around the homepage ends: one line over the fire, and one thing to do (night.css .nt-end), as the homepage does.
export function Cta({ title, body, children }: { title: React.ReactNode; body?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id="start" aria-labelledby="start-h" className="nt nt-end">
      <Fire />
      <h2 id="start-h" className="bw-display mx-auto max-w-[16ch] text-[clamp(2.6rem,6vw,5rem)]">{title}</h2>
      {body && <p className="mx-auto mt-5 max-w-[34rem] text-[18px] leading-relaxed text-pretty text-[var(--film-soft)]">{body}</p>}
      <div className="mx-auto mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center">{children}</div>
    </section>
  );
}
