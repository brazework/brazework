import { cn } from "@/lib/forge";
import { Gem } from "@/components/app/gem";

// The one next step on a page (docs/design/app.md): an icon, one sentence, one button. A page shows at
// most one. The page decides the step; this only draws it (the project page's logic is lib/next-step.ts).
// `toward`: the member's goal ("a summer internship in power electronics"), so the step reads as a
// step toward it. `aside`: something quiet after the button, like a "Set a goal" link.

export const nextButtonCls = "btn-ink inline-flex h-10 shrink-0 sm:h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold motion-reduce:active:scale-100";

export function NextStrip({ icon, toward, action, aside, label = "Next", id, className, children }: {
  icon: React.ReactNode; toward?: string | null; action?: React.ReactNode; aside?: React.ReactNode; label?: string; id?: string; className?: string; children: React.ReactNode;
}) {
  return (
    <section id={id} aria-label={label} className={cn("panel-raised flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-2xl px-4 py-3.5", className)}>
      <Gem tone="brand">{icon}</Gem>
      <p className="min-w-0 flex-1 basis-56 text-[0.9375rem] leading-snug text-text-2">
        {toward && <span className="font-medium text-text">Toward {toward}: </span>}
        {children}
      </p>
      {action}
      {aside}
    </section>
  );
}
