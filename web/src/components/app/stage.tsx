import { cn } from "@/lib/forge";

// What every place in the app opens on (2026-12-29): one raised sheet (globals.css .stage)
// with its title, its number and what you do here.

export function Stage({ as: Tag = "div", className, children, ...rest }: { as?: "div" | "section" } & React.HTMLAttributes<HTMLElement>) {
  return <Tag {...rest} className={cn("stage", className)}>{children}</Tag>;
}

/** A place's title. */
export const stageTitle = "text-[clamp(1.5rem,2.2vw,1.875rem)] leading-[1.15] font-semibold tracking-[-0.022em] text-balance text-text";
