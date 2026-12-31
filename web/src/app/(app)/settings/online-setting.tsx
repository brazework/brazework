"use client";
import { useAppearOffline } from "@/components/presence/presence";

// Online status: whether others see the green dot when you're on Brazework (kept per browser).
export function OnlineStatusSetting() {
  const [off, setOff] = useAppearOffline();
  return <label className="st-row"><span><b>Show when I&apos;m online</b><span>Others see a green dot on your photo while Brazework is open. Off means you appear offline on this browser; you still see who&apos;s online.</span></span><input type="checkbox" role="switch" checked={!off} onChange={(e) => setOff(!e.target.checked)} aria-label="Show when I'm online" /></label>;
}
