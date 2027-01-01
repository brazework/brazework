"use client";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import "./seam.css";

/** The seam: a line of copper from a result to the person who signed it, warm for a moment as it comes into view. Brazing
 *  joins two pieces of metal; this joins the work to someone who saw it. Only ever drawn for a real signature. */
/** `byHref`: the signer's own page (a member), or the club or team page when its officers signed; the name links there, so the graph joins up (Josh, 2026-12-31). */
export function Seam({ title, detail = "", by, role = "", href, byHref = "", big = false }: { title: string; detail?: string; by: string; role?: string; href: string; byHref?: string; big?: boolean }) {
  const calm = useReducedMotion();
  return (
    <motion.div className="sgn" data-big={big || undefined} initial="cold" whileInView="lit" viewport={{ once: true, amount: 0.6 }}>
      <motion.i aria-hidden="true" className="sgn-line" variants={{ cold: { scaleY: 0 }, lit: { scaleY: 1 } }} transition={{ duration: calm ? 0 : 0.9, ease: [0.65, 0, 0.2, 1] }} />
      <motion.i aria-hidden="true" className="sgn-heat" variants={{ cold: { top: "0%", opacity: 0 }, lit: { top: ["0%", "100%"], opacity: calm ? 0 : [0, 1, 1, 0] } }} transition={{ duration: calm ? 0 : 1.5, ease: [0.65, 0, 0.2, 1] }} />
      {title && <p className="sgn-what"><Link prefetch={false} href={href}>{title}</Link></p>}
      {detail && <p className="sgn-more">{detail}</p>}
      <p className="sgn-by"><span>{byHref || !title ? <Link prefetch={false} href={byHref || href}>{by}</Link> : by}</span><em>{role ? `${role}, saw it and signed` : "saw it and signed"}</em></p>
    </motion.div>
  );
}
