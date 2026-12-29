"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AUDIENCES, tiersFor, type Audience, type Tier } from "@/lib/pricing";

// /pricing's plans (2026-12-21, the homepage's raised cards since 2026-12-28): three to an audience, one
// filled button each, and the one to start with ringed in copper. The switcher sticks under the bar and marks
// the audience you're reading. Every name, price, note, point and button comes straight from
// lib/pricing.ts, unchanged; a point still being built says so in quieter type instead of brackets.
const SOON = /\s*\((coming soon|building with pilot companies)\)$/i;

export function PriceList() {
  const [here, setHere] = useState<Audience>(AUDIENCES[0].id);
  useEffect(() => {
    const els = AUDIENCES.map((a) => document.getElementById(`audience-${a.id}`)).filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver((entries) => {
      const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (seen) setHere(seen.target.id.replace("audience-", "") as Audience);
    }, { rootMargin: "-30% 0px -60% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div>
      <nav aria-label="Plans for" className="fp-switch">
        {AUDIENCES.map((a) => <a key={a.id} href={`#pricing-${a.id}`} aria-current={here === a.id ? "true" : undefined}>{a.label}</a>)}
      </nav>

      <div className="flex flex-col gap-20 md:gap-28">
        {AUDIENCES.map((a) => (
          <section key={a.id} id={`audience-${a.id}`} aria-labelledby={`pricing-${a.id}`}>
            <h2 id={`pricing-${a.id}`} className="bw-h2 scroll-mt-44">{a.label}</h2>
            <p className="mt-4 max-w-[38rem] text-[17px] leading-relaxed text-[var(--bw-muted)]">{a.line}</p>
            <div className="fp-plans">{tiersFor(a.id).map((t) => <Plan key={t.id} t={t} />)}</div>
          </section>
        ))}
      </div>
    </div>
  );
}

function Plan({ t }: { t: Tier }) {
  return (
    <article id={`plan-${t.id}`} className={t.featured ? "bw-col bw-col-us fp-plan" : "bw-col fp-plan"}>
      <h3 className="fp-plan-n">{t.name}</h3>
      <p className="fp-plan-p">{t.price}</p>
      <p className="fp-plan-note">{t.note}</p>
      <p className="fp-plan-cta"><Link href={t.cta.href} className={t.featured ? "bw-btn w-full" : "bw-btn bw-btn-ghost w-full"}>{t.cta.label}</Link></p>
      <ul>
        {t.points.map((x) => {
          const soon = x.match(SOON);
          return <li key={x}>{soon ? x.replace(SOON, "") : x}{soon && <> <span className="fp-soon">{soon[1][0].toUpperCase() + soon[1].slice(1)}</span></>}</li>;
        })}
      </ul>
    </article>
  );
}
