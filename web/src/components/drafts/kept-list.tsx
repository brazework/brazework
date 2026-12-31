"use client";
import { useState, type ReactNode } from "react";

type Item = { id: string; node: ReactNode };

/** The drafts you were shown, until you leave the page. The page can refresh the moment you answer one (a notification
 *  arrives), and the server no longer lists it: its card stays, so you still see what happened. */
export function KeptList({ items, children }: { items: Item[]; children: ReactNode }) {
  const [kept, setKept] = useState(items);
  const [last, setLast] = useState(items);
  if (items !== last) {
    setLast(items);
    const now = new Map(items.map((i) => [i.id, i]));
    setKept([...items.filter((i) => !kept.some((k) => k.id === i.id)), ...kept.map((k) => now.get(k.id) ?? k)]);
  }
  if (!kept.length) return null;
  return (
    <section id="drafts" aria-label="Waiting drafts" className="mt-6 scroll-mt-24 text-left">
      {children}
      <ul className="space-y-4">{kept.map((k) => <li key={k.id}>{k.node}</li>)}</ul>
    </section>
  );
}
