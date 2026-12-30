import { cn } from "@/lib/forge";

// What every place in the app opens on (2026-12-29): one raised sheet (globals.css .stage)
// with its title, its number and what you do here.

export function Stage({ as: Tag = "div", className, children, ...rest }: { as?: "div" | "section" } & React.HTMLAttributes<HTMLElement>) {
  return <Tag {...rest} className={cn("stage", className)}>{children}</Tag>;
}

/** A place's title. */
export const stageTitle = "text-[clamp(1.75rem,3vw,2.375rem)] leading-[1.1] font-semibold tracking-[-0.028em] text-balance text-text";
