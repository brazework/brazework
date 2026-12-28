// The last thing on every front page: one line, one thing to do, all copper (front.css .cta).
export function Cta({ title, body, children }: { title: React.ReactNode; body: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id="start" aria-labelledby="start-h" data-tone="ink" className="cta">
      <div className="fp-wrap">
        <h2 id="start-h" className="cta-h">{title}</h2>
        <div className="cta-row"><p className="cta-p">{body}</p><div className="sh-act mt-0!">{children}</div></div>
      </div>
    </section>
  );
}
