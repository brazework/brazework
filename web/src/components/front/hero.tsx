"use client";
import { Check, TriangleAlert } from "lucide-react";
import { usePin } from "@/components/home/use-pin";
import { SeamLight } from "./seam-light";
import { TALKS } from "./talks";
import { WorkArt } from "./work-art";

// The front page's first screen (2026-12-27): what someone did on one page, the question to ask on the other,
// joined by a molten copper seam, which is what brazing is. The two pages open flat as you scroll (front.css).
// It turns through five kinds of work until you pick one or point at it. Without JavaScript the first shows.
// Every person and piece of work is made up, and the page says so.
export function Hero({ title, lead, actions }: { title: string; lead: React.ReactNode; actions: React.ReactNode }) {
  const { ref, step, go } = usePin(TALKS.length, undefined, 6500);
  return (
    <section id="top" aria-labelledby="top-h" data-tone="ink" className="hx">
      <SeamLight beat={step} />
      <div className="hx-in">
        <h1 id="top-h" className="hx-h">{title}</h1>
        <div className="hx-row"><p className="hx-p">{lead}</p><div className="hx-act">{actions}</div></div>
        <div ref={ref as React.RefObject<HTMLDivElement | null>} className="hx-joint">
          <div role="group" aria-label="Pick a kind of work" className="hx-picks">
            {TALKS.map((t, i) => <button key={t.id} type="button" aria-pressed={i === step} onClick={() => go(i)}>{t.field}</button>)}
          </div>
          <div className="hx-book">
            <div className="hx-page is-work">
              {TALKS.map((t, i) => (
                <div key={t.id} className="hx-side" data-on={i === step || undefined} inert={i !== step}>
                  <p className="hx-tag">What they did</p>
                  <h2 className="hx-work">{t.work}</h2>
                  <WorkArt id={t.id} />
                  <p className="hx-said">&ldquo;{t.a}&rdquo;</p>
                  <p className="hx-who">{t.who}. Example person and work.</p>
                </div>
              ))}
            </div>
            <span data-seam aria-hidden="true" className="hx-seam"><i key={step} /></span>
            <div className="hx-page is-ask">
              {TALKS.map((t, i) => (
                <div key={t.id} className="hx-side" data-on={i === step || undefined} inert={i !== step}>
                  <p className="hx-tag">What to ask</p>
                  <p className="hx-ask">{t.ask}</p>
                  <p className="hx-left">{t.left}</p>
                  <div className="hx-hear">
                    <p><b><Check aria-hidden="true" />Good answer</b>{t.good}</p>
                    <p><b><TriangleAlert aria-hidden="true" />Worry if</b>{t.worry}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
