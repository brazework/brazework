"use client";
import { ExternalLink } from "lucide-react";
import { useState, useTransition } from "react";
import { shareProofGraph } from "@/lib/proof-graph-share";
import { linkedinShareUrl } from "@/lib/verify-public";

// On your own profile: share your proof graph as a public link and post it on LinkedIn (LinkedIn's
// share box reads the link's preview image, /g/<token>/opengraph-image). Nothing is public until you
// press Share, and nothing is posted for you: LinkedIn opens and you post it there.
export function ProofGraphShare({ token: initial }: { token: string | null }) {
  const [token, setToken] = useState(initial);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const btn = "brain-chip gap-1.5 font-medium disabled:opacity-60";
  const set = (on: boolean) => start(async () => {
    const r = await shareProofGraph(on);
    setNote(r.message);
    if (r.ok) setToken(r.token);
  });
  const url = token ? `${typeof window === "undefined" ? "" : window.location.origin}/g/${token}` : "";
  if (!token) {
    return (
      <div className="flex flex-col items-end gap-1">
        <button type="button" data-share-graph onClick={() => set(true)} disabled={pending} className={btn}>{pending ? "Sharing…" : "Share as a link"}</button>
        {note && <p role="status" className="text-xs text-[var(--ink-3)]">{note}</p>}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap justify-end gap-2">
        <a href={linkedinShareUrl(url)} target="_blank" rel="noopener noreferrer" data-graph-linkedin className={`${btn} !bg-[#fff8f1] !text-[#1b120d]`}>Post on LinkedIn</a>
        <button type="button" onClick={() => navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => {})} className={btn}>{copied ? "Copied" : "Copy link"}</button>
        <a href={`/g/${token}`} target="_blank" rel="noopener noreferrer" data-graph-public className={btn}><ExternalLink className="size-4" /> Open</a>
      </div>
      <p role="status" className="text-xs text-[var(--ink-3)]">
        {note || "Anyone with the link can ask this record a question."}{" "}
        <button type="button" data-stop-graph onClick={() => set(false)} disabled={pending} className="underline underline-offset-2 hover:text-[var(--ink)]">Stop sharing</button>
      </p>
    </div>
  );
}
