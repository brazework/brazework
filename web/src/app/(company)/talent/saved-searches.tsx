"use client";
import { Bell, BellOff, BookmarkPlus, Loader2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { removeSearch, saveSearch, setAlert, type SavedState } from "./actions";

// Save the search on screen; Friday brings the people who match it and had work signed that week.
// It stays mounted once the search is saved (`saved`), with only the button gone: saving revalidates
// /talent, and unmounting with the refresh used to take the "Saved." confirmation with it, sometimes
// before anyone saw it. The page keys it by the search, so another search starts without a message.
export function SaveSearch({ params, name, saved = false }: { params: Record<string, string>; name: string; saved?: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<SavedState | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-2" aria-live="polite">
      {!saved && <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => setMsg(await saveSearch(params, name)))}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-medium text-text transition hover:border-line-strong hover:bg-hover disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : <BookmarkPlus className="size-3.5" />} Save search
      </button>}
      {msg &&<span role="status" className={`text-xs ${msg.ok ? "text-ok" : "text-danger"}`}>{msg.message}</span>}
    </span>
  );
}

// A saved search's controls: the Friday email on or off, and remove.
export function SavedControls({ id, name, alert }: { id: string; name: string; alert: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const run = (fn: () => Promise<SavedState>) => start(async () => { const r = await fn(); setErr(r.ok ? "" : r.message); });
  const btn = "grid size-8 place-items-center rounded-lg text-muted transition hover:bg-hover hover:text-text disabled:opacity-60";
  return (
    <>
      {err && <span role="alert" className="text-xs text-danger">{err}</span>}
      <button type="button" disabled={pending} onClick={() => run(() => setAlert(id, !alert))} className={btn}
        aria-label={alert ? `Turn off the Friday email for ${name}` : `Turn on the Friday email for ${name}`} title={alert ? "Friday email on" : "Friday email off"}>
        {alert ? <Bell className="size-4" /> : <BellOff className="size-4" />}
      </button>
      <button type="button" disabled={pending} onClick={() => run(() => removeSearch(id))} className={btn} aria-label={`Remove ${name}`} title="Remove">
        <X className="size-4" />
      </button>
    </>
  );
}
