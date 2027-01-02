"use client";
import { useLayoutEffect } from "react";

/** Marks the document while a public page is on screen (night.css [data-site]; `front` is the homepage), and only then: Next keeps
 *  a page you've left in the document, hidden, so a style that looks for the page would go on colouring the next one. Every
 *  public page stands on one colour from the bar to the footer: one black at night, one light by day (2027-01-01).
 *  layout.tsx sets the same marks before the first paint. */
export function Ground({ front = false }: { front?: boolean }) {
  useLayoutEffect(() => { const d = document.documentElement.dataset; d.site = ""; if (front) d.front = ""; return () => { delete d.site; if (front) delete d.front; }; }, [front]);
  return null;
}
