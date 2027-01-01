"use client";
import { useEffect, useRef, type ReactNode } from "react";

// The long lists under a portfolio (every signed result, the posts, editing), closed until they're wanted. A link to one or to
// something inside it (#edit-work from a project's Edit) opens it and goes there; without this it would lead to a closed fold.
export function Fold({ id, title, tour, children }: { id: string; title: string; tour?: string; children: ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const reveal = () => {
      const at = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
      if (!at || !box.current?.contains(at) || box.current.open) return;
      box.current.open = true;
      requestAnimationFrame(() => at.scrollIntoView({ block: "start" }));
    };
    reveal();
    addEventListener("hashchange", reveal);
    return () => removeEventListener("hashchange", reveal);
  }, []);
  return <details ref={box} id={id} data-tour={tour} className="sa-edit scroll-mt-24"><summary>{title}</summary>{children}</details>;
}
