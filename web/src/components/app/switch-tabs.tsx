"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/forge";

type Item = { id: string; label: string; count?: number; content: React.ReactNode };

const subscribe = (cb: () => void) => { window.addEventListener("hashchange", cb); return () => window.removeEventListener("hashchange", cb); };

// In-page tabs that slide between sections without a page load. The URL hash picks the tab
// (so /profile#projects still lands on Projects), and picking a tab updates the hash.
export function SwitchTabs({ items, name, className, trailing }: { items: Item[]; name: string; className?: string; trailing?: React.ReactNode }) {
  const hash = useSyncExternalStore(subscribe, () => location.hash.slice(1), () => "");
  // The hash is the only source of truth; clicking a tab rewrites it (replaceState fires no event,
  // so a state bump re-reads it), and links like <a href="#posts"> switch tabs via hashchange.
  const [, rerender] = useState(0);
  const active = items.find((i) => i.id === hash)?.id ?? items[0].id;
  const current = items.find((i) => i.id === active)!;

  // A plain #link moves the address without Next knowing, and the next refresh (a notification, a saved
  // change) would put the old one back, and the old tab with it. Writing it again tells Next where we are.
  useEffect(() => {
    const keep = () => window.history.replaceState(null, "", window.location.href);
    window.addEventListener("hashchange", keep);
    return () => window.removeEventListener("hashchange", keep);
  }, []);

  // Arriving on a link to a tab that wasn't on the page yet (/profile#proof): the browser had nothing to
  // jump to, so go there once it shows. The first tab is what the page opens on, so it doesn't move.
  const root = useRef<HTMLDivElement>(null);
  const ids = items.map((i) => i.id).join(",");
  useEffect(() => {
    if (ids.split(",").slice(1).includes(location.hash.slice(1))) root.current?.scrollIntoView({ block: "start" });
  }, [ids]);

  return (
    <div ref={root} className={cn("scroll-mt-24", className)}>
      {/* Underline tabs on a hairline (Linear), sticky so the switch stays at hand on a long record.
          `trailing`: the section's one action (Add project), on the same line. */}
      <div className="sticky top-[var(--m-top)] z-20 -mx-1 flex items-center gap-3 border-b border-line bg-bg/85 px-1 backdrop-blur md:top-0">
        <div role="tablist" aria-label={name} className="no-scrollbar flex min-w-0 flex-1 gap-5 overflow-x-auto">
          {items.map((i) => (
            <button
              key={i.id}
              role="tab"
              id={`tab-${i.id}`}
              aria-selected={i.id === active}
              aria-controls={`panel-${i.id}`}
              onClick={() => { history.replaceState(null, "", `#${i.id}`); rerender((n) => n + 1); }}
              className={cn("relative -mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 py-2.5 text-[14px] transition", i.id === active ? "border-text font-medium text-text" : "border-transparent text-muted hover:text-text")}
            >
              {i.label}
              {i.count !== undefined && <span className="rounded-md bg-raised px-1.5 text-[11px] leading-5 text-text-2 tabular-nums">{i.count}</span>}
            </button>
          ))}
        </div>
        {trailing && <div className="flex shrink-0 items-center gap-1.5 py-1.5">{trailing}</div>}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={active}
          role="tabpanel"
          id={`panel-${active}`}
          aria-labelledby={`tab-${active}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="mt-4"
        >
          {current.content}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
