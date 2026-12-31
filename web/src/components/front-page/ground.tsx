"use client";
import { useLayoutEffect } from "react";

/** Marks the document while the homepage is on screen (front-page.css), and only then: Next keeps a page you've left in the
 *  document, hidden, so a style that looks for the page would go on colouring the next one. */
export function Ground() {
  useLayoutEffect(() => { const d = document.documentElement; d.dataset.front = ""; return () => { delete d.dataset.front; }; }, []);
  return null;
}
