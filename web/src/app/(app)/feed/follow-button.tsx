"use client";
import { Check, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { toggleFollow } from "@/lib/network";

// One-click follow from a post or Home's "People to know" (rail-people.tsx). Following shows their posts and
// signed work in your Following tab; tapping again undoes it.
export function FollowButton({ id, name, following = false, onChange }: { id: string; name: string; following?: boolean; onChange?: (on: boolean) => void }) {
  const [on, setOn] = useState(following);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const flip = () => start(async () => {
    setError("");
    const next = !on;
    setOn(next); onChange?.(next);
    const r = await toggleFollow(id, next).catch(() => ({ ok: false, message: "Couldn't do that. Check your connection." }));
    if (r && !r.ok) { setOn(!next); onChange?.(!next); setError(r.message); }
  });
  return (
    <span className="flex shrink-0 flex-col items-end">
      <button type="button" onClick={flip} disabled={pending} aria-pressed={on} aria-label={on ? `Unfollow ${name}` : `Follow ${name}`}
        className={on
          ? "inline-flex h-7 items-center gap-1 rounded-full border border-line px-2.5 text-xs text-muted transition hover:text-text"
          : "inline-flex h-7 items-center gap-1 rounded-full bg-text px-2.5 text-xs font-medium text-surface transition hover:opacity-90 active:scale-95"}>
        {on ? <><Check className="size-3" /> Following</> : <><Plus className="size-3" /> Follow</>}
      </button>
      {error && <span role="alert" className="mt-0.5 max-w-28 text-right text-[11px] text-danger">{error}</span>}
    </span>
  );
}
