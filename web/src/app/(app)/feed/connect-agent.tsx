import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Orb } from "@/components/landing/orb";

// Add Brazework to Claude (or the AI you use), on Home (Linear FIX-92): for members who haven't connected an AI tool yet.
// Gone once they have. The same orb as the landing page, so it reads as the same idea.
// Sleek pass (2026-11-30): one line of why and one button, so it sits in the rail like the other cards.
export function ConnectAgentCard() {
  return (
    <section aria-label="Add Brazework to your AI" className="glass-card rounded-3xl p-4">
      <div className="flex items-center gap-3">
        <Orb tone="auto" className="size-8 shrink-0" />
        <div className="min-w-0">
          <h2 className="text-sm font-semibold tracking-tight">Add Brazework to Claude</h2>
          <p className="text-xs text-muted">Or Cursor, VS Code and Codex</p>
        </div>
      </div>
      <p className="mt-3 text-sm leading-snug text-text-2">Tell your AI what you finished. It shows what it will add and waits for your yes.</p>
      <Link href="/settings/tools" className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-surface-2 px-3 py-2 text-sm font-medium transition hover:bg-hover">
        Connect in a minute <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </section>
  );
}
