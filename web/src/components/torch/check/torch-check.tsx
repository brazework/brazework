"use client";
import { Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Ember } from "@/components/ember/ember";
import { torchCheck } from "@/lib/torch-check";
import type { Checked } from "@/lib/torch-check-words";
import { CheckedCard, type Shot } from "./checked-card";

export type CheckRow = { state: "working" | "ready" | "failed"; found: Checked | null; checked_at: string | null };

/** On a milestone row: what Torch saw, or the owner's button to have it look. Torch never signs. */
export function TorchCheck({ id, row, own, hasProof, waiting, shots = [] }: { id: string; row?: CheckRow | CheckRow[] | null; own: boolean; hasProof: boolean; /** It's out for a signature: the check matters most now. */ waiting: boolean; shots?: Shot[] }) {
  const first = Array.isArray(row) ? row[0] : row;
  const [got, setGot] = useState<Checked | null>(first?.state === "ready" && first.found ? { ...first.found, checked_at: first.checked_at ?? undefined } : null);
  const [msg, setMsg] = useState(""), [busy, go] = useTransition();
  const ask = () => go(async () => {
    setMsg("");
    const r = await torchCheck(id);
    if (r.state === "read" && r.found) { setGot({ ...r.found, checked_at: new Date().toISOString() }); return; }
    setMsg(r.state === "nothing" ? "Add a photo or a link first, so there's something to read." : r.state === "off" ? "Torch is off right now." : r.state === "wait" ? "Torch is already looking, or has looked enough today. Try again in a bit." : "Torch couldn't read it this time.");
  });
  if (got) return <CheckedCard c={got} small shots={shots} />;
  if (!own || !hasProof) return null;
  return (
    <div>
      <button type="button" className="tck-ask" disabled={busy} onClick={ask}>{busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Ember size={20} mood="idle" />}{busy ? "Torch is reading the evidence" : waiting ? "Have Torch check it before they sign" : "Have Torch check the evidence"}</button>
      {msg && <p className="tck-note" role="status">{msg}</p>}
    </div>
  );
}
