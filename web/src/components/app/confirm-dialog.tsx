"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/forge";

// The app's own yes/no question, in place of the browser's confirm(). The browser's box looks foreign,
// can't be styled, and some browsers (embedded views, automation) answer it with Cancel by themselves.
// Ask from anywhere: `if (await askConfirm({ title: "Delete this project?", confirmLabel: "Delete", danger: true })) …`
// One dialog for the whole app, mounted in the layout next to ReportDialog.

export type ConfirmAsk = { title: string; body?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean };
type Request = ConfirmAsk & { resolve: (yes: boolean) => void };

export function askConfirm(ask: ConfirmAsk): Promise<boolean> {
  return new Promise((resolve) => {
    // With no dialog mounted (a page outside the app layout), fall back to the browser's own box.
    const handled = !window.dispatchEvent(new CustomEvent<Request>("forge:confirm", { detail: { ...ask, resolve }, cancelable: true }));
    if (!handled) resolve(window.confirm([ask.title, ask.body].filter(Boolean).join("\n\n")));
  });
}

export function ConfirmDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [req, setReq] = useState<Request | null>(null);
  useEffect(() => {
    const open = (e: Event) => {
      e.preventDefault(); // tells askConfirm a dialog is here
      setReq((prev) => { prev?.resolve(false); return (e as CustomEvent<Request>).detail; });
    };
    window.addEventListener("forge:confirm", open);
    return () => window.removeEventListener("forge:confirm", open);
  }, []);
  useEffect(() => { if (req) ref.current?.showModal(); else ref.current?.close(); }, [req]);
  const answer = (yes: boolean) => { req?.resolve(yes); setReq(null); };
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby={req?.body ? "confirm-body" : undefined}
      onCancel={(e) => { e.preventDefault(); answer(false); }}
      onClick={(e) => { if (e.target === e.currentTarget) answer(false); }}
      className="m-auto w-[min(420px,calc(100vw-24px))] rounded-3xl border border-line bg-surface p-0 text-text shadow-[var(--shadow)] backdrop:bg-bg/70 backdrop:backdrop-blur-sm"
    >
      {req && (
        <div className="flex flex-col gap-5 p-6">
          <div>
            <h2 id="confirm-title" className="text-lg font-semibold tracking-tight text-balance">{req.title}</h2>
            {req.body && <p id="confirm-body" className="mt-1.5 text-sm leading-relaxed text-muted">{req.body}</p>}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" autoFocus onClick={() => answer(false)} className="inline-flex h-10 items-center rounded-lg border border-line px-4 text-sm font-medium text-text-2 transition hover:border-line-strong hover:text-text">
              {req.cancelLabel ?? "Cancel"}
            </button>
            <button type="button" onClick={() => answer(true)} className={cn("inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium", req.danger ? "bg-danger text-white hover:opacity-90" : "btn-ink")}>
              {req.confirmLabel ?? "OK"}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
