"use client";
import { MoreHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/forge";

// The small tools for one thing (a project, a result) behind one "⋯", so the thing itself stays calm and
// readable. Plain buttons in a labelled group, so Tab walks them. Closes on Escape (back to the button), on
// a click outside, and when one is chosen. What holds it lifts above its neighbours while it's open
// (has-[[data-tools-open]]:z-20).
export type Tool = { label: string; icon: React.ReactNode; run: () => void; danger?: boolean; off?: boolean; mark?: string };

export function ToolMenu({ label, tools, className }: { label: string; tools: (Tool | false | null | undefined)[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const list = tools.filter((t): t is Tool => !!t);
  if (!list.length) return null;
  return (
    <div ref={root} data-tools-open={open || undefined} className={cn("relative shrink-0 print:hidden", className)}>
      <button ref={button} type="button" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen((o) => !o)} className="grid size-9 place-items-center rounded-full text-muted transition hover:bg-hover hover:text-text">
        <MoreHorizontal className="size-5" />
      </button>
      {open && (
        <div role="group" aria-label={label} className="absolute right-0 z-30 mt-1 w-60 rounded-2xl border border-line bg-surface p-1.5 shadow-lg">
          {list.map((t) => (
            <button key={t.label} type="button" disabled={t.off} {...(t.mark ? { [t.mark]: "" } : {})} onClick={() => { setOpen(false); t.run(); }}
              className={cn("flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[max(13px,0.875rem)] transition hover:bg-hover disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0", t.danger ? "text-danger" : "text-text-2 hover:text-text")}>
              {t.icon}{t.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
