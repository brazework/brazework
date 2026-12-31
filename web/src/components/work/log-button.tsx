"use client";
import { focusLogBox, LOG_OPEN } from "@/lib/log-box";

/** Opens the box for logging work, over whatever page you're on. */
export function LogButton({ children, className = "btn-ink" }: { children: React.ReactNode; className?: string }) {
  return <button type="button" className={className} onClick={() => { if (window.dispatchEvent(new CustomEvent(LOG_OPEN, { cancelable: true }))) focusLogBox(); }}>{children}</button>;
}
