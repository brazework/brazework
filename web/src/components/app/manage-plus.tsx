"use client";
import { Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { managePlus } from "@/lib/money";
import { cn } from "@/lib/forge";

// Manage or cancel Plus (BRA-145): opens Stripe's customer portal for the member's own subscription
// (lib/money.ts managePlus redirects there). Used in Settings → Your plan and on /plus.
export function ManagePlusButton({ className }: { className?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <button type="button" disabled={pending} onClick={() => start(async () => { const r = await managePlus(); if (!r.ok) setError(r.message); })}
        className={cn("inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg border border-line px-4 text-sm font-medium transition hover:bg-hover disabled:opacity-60", className)}>
        {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />} Manage or cancel
      </button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
