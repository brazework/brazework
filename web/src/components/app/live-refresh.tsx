"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { getBrowserClient } from "@/lib/supabase/client";

// Supabase Realtime: when any of these tables change, re-render the current server page.
// Debounced like live() in the vanilla app's supabase.js. Row-level security still applies:
// the browser only hears about rows the signed-in person can read.
// `quietOn`: pages where it stays out of the way. Home is one: a refresh there re-renders the whole
// feed (~100 database requests) for a badge; its own "N new posts" pill covers posts (Linear FIX-77).
// `every` (seconds): also re-check on a timer while the tab is visible, and when it comes back into
// view. For pages whose numbers come from tables Realtime doesn't carry (milestones: the school
// portal and class pages), so a signature or a new milestone shows up without a reload.
// A plain #link (a result in the log, a fold) moves the address without Next knowing, and the next refresh
// (a notification, a saved change) would put the old one back and jump the page. Writing it again tells
// Next where we are. Here because every signed-in page renders this; the tab strip that used to do it is gone.
export function KeepHash() {
  useEffect(() => {
    const keep = () => window.history.replaceState(null, "", window.location.href);
    window.addEventListener("hashchange", keep);
    return () => window.removeEventListener("hashchange", keep);
  }, []);
  return null;
}

export function LiveRefresh({ tables, delay = 400, quietOn = [], every }: { tables: string[]; delay?: number; quietOn?: string[]; every?: number }) {
  const router = useRouter();
  const quiet = quietOn.join(",");
  const key = tables.join(",");
  useEffect(() => {
    // Read here, not with usePathname(): that would make every page using this wait to prerender.
    if (quiet && quiet.split(",").includes(window.location.pathname)) return;
    const sb = getBrowserClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), delay);
    };
    const ch = sb.channel(`live-${key}-${Math.random().toString(36).slice(2)}`);
    for (const table of key.split(",").filter(Boolean)) {
      ch.on("postgres_changes", { event: "*", schema: "public", table }, refresh);
    }
    ch.subscribe();
    const tick = every ? setInterval(() => { if (document.visibilityState === "visible") refresh(); }, every * 1000) : undefined;
    const onShow = () => { if (every && document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearTimeout(timer);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onShow);
      sb.removeChannel(ch);
    };
  }, [key, delay, router, quiet, every]);
  return null;
}
