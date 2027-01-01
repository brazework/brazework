import Image from "next/image";
import { BrandMark } from "@/components/brand-mark";
import type { CardFacts } from "@/lib/work-card";
import "./cards.css";

/** The card itself: the real work, joined by a line of copper to the person who saw it. The joint is drawn only for a real
 *  signature; without one it's a dashed line and says so. The same card on the shelf, in the preview and on the link. */
export function CardFace({ c, look = "light", big = false, eager = false }: { c: CardFacts; look?: "light" | "dark"; big?: boolean; eager?: boolean }) {
  return (
    <div className="wc" data-look={look} data-big={big || undefined} data-signed={c.by ? "" : undefined}>
      <div className="wc-pic">{c.photo ? <Image src={c.photo} alt={`Photo of ${c.title}`} fill unoptimized loading={eager ? "eager" : "lazy"} sizes="(min-width: 48rem) 30rem, 100vw" /> : <p>{c.words || "No photo yet"}</p>}</div>
      <i className="wc-joint" aria-hidden="true" />
      <div className="wc-say">
        <h3>{c.title}</h3>
        {c.result && <p className="wc-result">{c.result}{c.detail && `. ${c.detail}`}</p>}
        <p className="wc-by">{c.by ? <><b>{c.by}</b> saw it and signed{c.role && <span>{c.role}</span>}</> : c.waiting ? "Waiting for a signature" : "Not signed yet"}</p>
        <p className="wc-who">{c.avatar ? <Image src={c.avatar} alt="" width={36} height={36} unoptimized /> : <i aria-hidden="true">{c.who.split(" ").map((w) => w[0]).slice(0, 2).join("")}</i>}<span><b>{c.who}</b>{c.headline && <em>{c.headline}</em>}</span><BrandMark size={20} seam /></p>
      </div>
    </div>
  );
}
