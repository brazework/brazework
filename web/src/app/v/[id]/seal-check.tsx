"use client";
import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { checkSignature } from "@/lib/seal-actions";
import { verifyDay } from "@/lib/verify-public";

type Result = Awaited<ReturnType<typeof checkSignature>>;
const when = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

// "Check this signature": reads the record and every file again and compares them with the seal made when it was signed. It
// says what it found, what changed if something did, and what a seal can't tell you.
export function SealCheck({ id, sealedAt, signedAt }: { id: string; sealedAt: string; signedAt: string }) {
  const [r, set] = useState<Result | "failed" | undefined>(undefined), [pending, start] = useTransition();
  const later = Date.parse(sealedAt) - Date.parse(signedAt) > 864e5;
  const run = () => start(async () => { try { set((await checkSignature(id)) ?? "failed"); } catch { set("failed"); } });
  const done = r && r !== "failed" ? r : null;
  return (
    <div data-seal={done ? (done.ok ? "ok" : "changed") : "ready"}>
      <p className="text-sm leading-relaxed text-text-2">{later ? `Signed on ${verifyDay(signedAt)}. Brazework sealed it later, on ${verifyDay(sealedAt)}, so the seal covers it from then on.` : `Brazework sealed this when it was signed: the words, the name and a fingerprint of every file.`}</p>
      <button type="button" onClick={run} disabled={pending} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong px-5 text-[0.9375rem] font-medium transition hover:bg-hover disabled:opacity-70 print:hidden">
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="size-4" aria-hidden="true" />}{pending ? "Reading it all again" : r ? "Check again" : "Check this signature"}
      </button>
      <div role="status" className="text-sm">
        {r === "failed" && <p className="mt-4 text-danger">That didn&apos;t load. Try again in a moment.</p>}
        {done && !pending && <div className="mt-4 rounded-2xl bg-surface-2 p-4">
          <p className={`flex items-center gap-2 font-semibold ${done.ok ? "text-ok" : "text-danger"}`}>{done.ok ? <ShieldCheck className="size-4 shrink-0" aria-hidden="true" /> : <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />}{done.ok ? "Nothing has changed since it was sealed" : done.real ? "Something changed since it was sealed" : "This seal isn't one of ours"}</p>
          {!done.ok && !done.real && <p className="mt-1.5 leading-relaxed text-text-2">The seal doesn&apos;t match our key. Don&apos;t rely on this page until the person asks us about it.</p>}
          {done.changes.length > 0 && <ul className="mt-2 space-y-2">{done.changes.map((c, i) => <li key={i}><b className="font-medium">{c.what}</b>{c.was !== undefined && <span className="block text-text-2">Sealed as &ldquo;{c.was || "nothing"}&rdquo;. Now &ldquo;{c.now || "nothing"}&rdquo;.</span>}</li>)}</ul>}
          {done.ok && <p className="mt-1.5 leading-relaxed text-text-2">The words and the signer match{done.files > 0 ? `, and so ${done.files === 1 ? "does the 1 file" : `do all ${done.files} files`}` : ""}. Checked at {when(done.at)}.</p>}
          {done.unread > 0 && <p className="mt-1.5 text-wait">{done.unread === 1 ? "1 file" : `${done.unread} files`} couldn&apos;t be read just now, so {done.unread === 1 ? "it wasn't" : "they weren't"} checked.</p>}
        </div>}
      </div>
      <p className="mt-4 text-[max(12px,0.8125rem)] leading-relaxed text-muted">A seal shows who signed and that nothing changed. It can&apos;t show that the claim is true: ask the person who signed. <a href={`/api/seals/${encodeURIComponent(id)}`} download className="underline underline-offset-2 hover:text-text">Download the seal</a> to check it yourself with <a href="/.well-known/brazework-seal-keys.json" className="underline underline-offset-2 hover:text-text">our public key</a>.</p>
    </div>
  );
}
