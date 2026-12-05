"use client";

import { useState, useTransition } from "react";
import { cn, friendlyError } from "@/lib/forge";
import { getBrowserClient } from "@/lib/supabase/client";

export function ProfileViewSharingSetting({ enabled }: { enabled: boolean }) {
  const [on, setOn] = useState(enabled);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function toggle() {
    start(async () => {
      setError("");
      const { data, error } = await getBrowserClient().rpc("set_profile_view_sharing", { p_on: !on });
      if (error) setError(friendlyError(error));
      else setOn(data === true);
    });
  }

  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <div id="profile-view-sharing-label" className="text-sm font-medium">Show my name and photo when I view a profile</div>
        <p id="profile-view-sharing-help" className="mt-0.5 text-xs text-muted">Only the profile owner can see you on future visits. Turn this off to hide your name and photo from their viewer list.</p>
        {error && <p role="alert" className="mt-2 text-xs text-danger">{error}</p>}
      </div>
      <button type="button" role="switch" aria-checked={on} aria-labelledby="profile-view-sharing-label" aria-describedby="profile-view-sharing-help" disabled={pending} onClick={toggle} className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60", on ? "bg-emerald-500" : "bg-raised")}>
        <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", on ? "left-[22px]" : "left-0.5")} />
      </button>
    </div>
  );
}
