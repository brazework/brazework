"use client";

import { useState, useTransition } from "react";
import { friendlyError } from "@/lib/forge";
import { saidSaved } from "@/lib/saved-note";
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
      else { setOn(data === true); saidSaved("Saved"); }
    });
  }

  return <label className="st-row"><span><b>Show my name and photo when I view a profile</b><span>Only the profile owner can see you on future visits. Turn this off to hide your name and photo from their viewer list.</span>{error && <span role="alert" className="text-danger!">{error}</span>}</span><input type="checkbox" role="switch" checked={on} disabled={pending} onChange={toggle} aria-label="Show my name and photo when I view a profile" /></label>;
}
