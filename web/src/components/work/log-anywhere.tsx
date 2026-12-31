"use client";
import { X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LOG_HREF, LOG_OPEN } from "@/lib/log-box";
import { myProjects } from "@/lib/projects";
import { LogBox, type Start } from "./log-box";

/** Log work from any page: the button opens the same box right here, and so does dropping a file anywhere on the page. */
export function LogAnywhere({ files, torch }: { files: boolean; torch: boolean }) {
  const path = usePathname(), dlg = useRef<HTMLDialogElement>(null), n = useRef(0);
  const [mine, setMine] = useState<{ id: string; title: string }[] | null>(null), [start, setStart] = useState<Start>(), [drag, setDrag] = useState(false);
  const open = useCallback((s: Omit<Start, "n"> = {}) => {
    setStart({ ...s, n: ++n.current });
    if (!dlg.current?.open) dlg.current?.showModal();
    void myProjects().then(setMine, () => setMine([]));
  }, []);
  const close = () => { dlg.current?.close(); };
  useEffect(() => {
    const go = (e: Event) => { e.preventDefault(); open((e as CustomEvent<Omit<Start, "n">>).detail ?? {}); };
    window.addEventListener(LOG_OPEN, go);
    return () => window.removeEventListener(LOG_OPEN, go);
  }, [open]);
  useEffect(() => {
    if (!files) return;
    // Anything that takes files itself (a form, a chat, the box) keeps them.
    const own = (e: DragEvent) => !e.dataTransfer?.types.includes("Files") || !!(e.target as Element | null)?.closest?.("form, dialog, [data-drop], .pb li, .tc") || /^\/(copilot|messages)/.test(path);
    const over = (e: DragEvent) => { if (own(e)) return setDrag(false); e.preventDefault(); setDrag(true); };
    const leave = (e: DragEvent) => { if (!e.relatedTarget) setDrag(false); };
    const drop = (e: DragEvent) => { setDrag(false); if (own(e) || e.defaultPrevented) return; e.preventDefault(); open({ files: [...e.dataTransfer!.files] }); };
    window.addEventListener("dragover", over); window.addEventListener("dragleave", leave); window.addEventListener("drop", drop);
    return () => { window.removeEventListener("dragover", over); window.removeEventListener("dragleave", leave); window.removeEventListener("drop", drop); };
  }, [files, open, path]);
  return (
    <>
      {drag && <div className="la-drop" aria-hidden="true"><p className="glass-over">Drop it anywhere to log it</p></div>}
      <dialog ref={dlg} className="la" aria-label="Log work" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
        <div className="la-in">
          <button type="button" className="la-x" aria-label="Close" onClick={close}><X aria-hidden="true" /></button>
          {mine ? <LogBox projects={mine} files={files} start={start} onSaved={close} extra={torch ? <Link className="ab-pick" href={LOG_HREF} onClick={close}>Tell Torch instead</Link> : undefined} /> : <p className="la-wait" role="status">Opening</p>}
        </div>
      </dialog>
    </>
  );
}
