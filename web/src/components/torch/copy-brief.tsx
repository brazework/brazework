"use client";
import { Check, Copy } from "lucide-react";
import { useState } from "react";

// The person running the call often isn't the admin who can open the brief. This puts the two questions on
// the clipboard as plain text (lib/torch/brief.ts briefText), to paste into their calendar invite.
export function CopyBrief({ text }: { text: string }) {
  const [said, setSaid] = useState<"" | "ok" | "no">("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setSaid("ok"); setTimeout(() => setSaid(""), 2600); } catch { setSaid("no"); }
  };
  return (
    <>
      <button type="button" onClick={copy} className="bench-s inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:underline">
        {said === "ok" ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}{said === "ok" ? "Copied. Send it only to your team" : "Copy for the interviewer"}
      </button>
      <span role="status" className="sr-only">{said === "ok" ? "Copied" : ""}</span>
      {said === "no" && <span role="alert" className="bench-s">Your browser blocked the copy. Select the questions below instead.</span>}
    </>
  );
}
