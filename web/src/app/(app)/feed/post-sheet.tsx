"use client";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { LiveRefresh } from "@/components/app/live-refresh";

/** A post over the feed. Escape, the cross or a click outside closes it and you're where you were. */
export function PostSheet({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = box.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={box} className="ps" aria-label="Post" onCancel={(e) => { e.preventDefault(); router.back(); }} onClick={(e) => { if (e.target === box.current) router.back(); }}>
      <div className="ps-in">
        <button type="button" className="ps-x" aria-label="Close" onClick={() => router.back()}><X aria-hidden="true" /></button>
        <LiveRefresh tables={["comments"]} />
        {children}
      </div>
    </dialog>
  );
}
