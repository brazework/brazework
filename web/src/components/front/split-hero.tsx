// The top of the front page, /hire and /engineers: the words on paper on the left, the product at work on a
// warm dark panel on the right, edge to edge. On a phone the panel follows the words. The bar reads
// data-tone="split" and turns its right-hand links light over the panel (home/nav.tsx).
export function SplitHero({ hid, title, lead, actions, children }: { hid: string; title: React.ReactNode; lead: React.ReactNode; actions: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id="top" aria-labelledby={hid} data-tone="split" className="sh">
      <div className="sh-words">
        <div className="sh-in">
          <h1 id={hid} className="sh-h">{title}</h1>
          <p className="sh-p">{lead}</p>
          <div className="sh-act">{actions}</div>
        </div>
      </div>
      <div className="sh-panel"><div className="sh-show">{children}</div></div>
    </section>
  );
}
