import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { Next } from "./next-words";

/** The one next thing for your own work, in a line under the box. The rest of it is on your Projects and with Torch. */
export function NextStrip({ next, title }: { next: Next; title: string }) {
  return (
    <section aria-label="Your next step" className="ns">
      <p><b>{next.ask}</b>{title && <span>{title}</span>}</p>
      <Link href={next.href} data-next-move>{next.go} <ArrowRight aria-hidden="true" /></Link>
    </section>
  );
}
