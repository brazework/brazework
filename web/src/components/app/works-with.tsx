import { BrandLogo } from "@/components/brand-logos";
import { GROUPS, HOW, type Group } from "@/lib/works-with";
import "./works-with.css";

/** The tools you already use, and what really happens with each today (lib/works-with.ts). */
export function WorksWith({ only }: { only?: Group["id"][] }) {
  return (
    <section id="works-with" aria-labelledby="ww-h" className="ww scroll-mt-24">
      <h2 id="ww-h">Works with what you use</h2>
      <p>What happens with each one today. What isn&apos;t built says so.</p>
      {GROUPS.filter((g) => !only || only.includes(g.id)).map((g) => (
        <div key={g.id}><h3>{g.name}</h3>
          <ul>{g.items.map((w) => <li key={w.name} data-how={w.how}><b>{w.mark && <BrandLogo mark={w.mark} className="size-4" />}{w.name}</b><span>{HOW[w.how]}</span><p>{w.does}</p></li>)}</ul>
        </div>
      ))}
    </section>
  );
}
