"use client";

import { useEffect, useRef } from "react";
import { getBrowserClient } from "@/lib/supabase/client";

export function ShareProfileVisit({ profileId }: { profileId: string }) {
  const sent = useRef(false);
  useEffect(() => {
    const share = () => {
      if (sent.current || document.visibilityState !== "visible") return;
      sent.current = true;
      void getBrowserClient().rpc("share_profile_visit", { p_profile: profileId }).then(() => undefined);
    };
    share();
    document.addEventListener("visibilitychange", share);
    return () => document.removeEventListener("visibilitychange", share);
  }, [profileId]);
  return null;
}
