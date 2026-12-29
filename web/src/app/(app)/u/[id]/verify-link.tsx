"use client";
import { ExternalLink, QrCode as QrIcon, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { QrCode } from "@/components/qr-code";
import { fromLinkedin, linkedinAddUrl, linkedinShareUrl, verifyUrl } from "@/lib/verify-public";

// Résumé verify link (supabase/verify-links.sql): the public page for one signed milestone and its QR
// code, to put on a résumé, and the LinkedIn kit for it (BRA-10, lib/verify-public.ts). The page is public while the milestone and its project are; it says so if
// the signature is ever revoked.
export function VerifyLinkButton({ id, title, signedAt }: { id: string; title: string; signedAt?: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 font-medium text-text-2 hover:text-text">
        <QrIcon className="size-3" /> LinkedIn &amp; verify link
      </button>
      {open && <VerifyLinkDialog id={id} title={title} signedAt={signedAt} onClose={() => setOpen(false)} />}
    </>
  );
}

function VerifyLinkDialog({ id, title, signedAt, onClose }: { id: string; title: string; signedAt?: string | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => { ref.current?.showModal(); }, []);
  const url = verifyUrl(typeof window === "undefined" ? "" : window.location.origin, id);
  const btn = "inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line px-3.5 text-sm font-medium transition hover:border-line-strong hover:bg-hover";
  const downloadQr = () => {
    const svg = document.querySelector<SVGSVGElement>("#verify-qr svg");
    if (!svg) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }));
    a.download = `brazework-verify-${id}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <dialog ref={ref} aria-label="Verify link for your résumé" onCancel={(e) => { e.preventDefault(); onClose(); }} className="m-auto max-h-[calc(100dvh-24px)] w-[min(440px,calc(100vw-24px))] overflow-y-auto rounded-3xl border border-line bg-surface p-0 text-text shadow-[var(--shadow)] backdrop:bg-black/60">
      <div className="flex flex-col gap-4 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight">Verify link</h2>
            <p className="mt-1 truncate text-sm text-muted">{title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-hover hover:text-text"><X className="size-4" /></button>
        </div>
        <p className="text-sm leading-relaxed text-text-2">Put this on your résumé. Anyone can open it, signed in or not, to see what you built, the evidence, who signed it and when. If a signature is ever withdrawn, the page says so. It works while this milestone and its project are public.</p>
        <div id="verify-qr" className="self-center rounded-xl border border-line bg-white p-2"><QrCode value={url} size={168} label={`QR code for ${url}`} /></div>
        <div className="flex gap-2">
          <input readOnly value={url} aria-label="Verify link" onFocus={(e) => e.currentTarget.select()} className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 text-sm" />
          <button type="button" onClick={() => { navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => {}); }} className={btn}>{copied ? "Copied" : "Copy"}</button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={downloadQr} className={btn}>Download QR</button>
          <a href={`/v/${encodeURIComponent(id)}`} target="_blank" rel="noopener noreferrer" className={btn}><ExternalLink className="size-4" />Open the page</a>
        </div>
        <p className="text-sm leading-relaxed text-text-2">Make it stronger: <Link href="/work/receipts" className="font-medium underline underline-offset-4">answer three questions from Torch</Link> about this work, then pick the answers to show on the page.</p>
        <LinkedinKit id={id} title={title} signedAt={signedAt} />
      </div>
    </dialog>
  );
}

// Put it on LinkedIn (BRA-10): Brazework works with LinkedIn, not against it. Each verified piece goes
// in the right place on the member's profile and links back here, so whoever reads the profile can
// open the proof. LinkedIn lets another site fill in only Licenses & certifications; a job, school or
// project takes a link through Add media, so that step is a copy and plain instructions. Nothing is
// posted or saved for the member: they save each one on LinkedIn themselves.
function LinkedinKit({ id, title, signedAt }: { id: string; title: string; signedAt?: string | null }) {
  const [copied, setCopied] = useState(false);
  const site = typeof window === "undefined" ? "" : window.location.origin;
  const link = fromLinkedin(site, id);
  const row = "flex flex-col gap-2 rounded-xl border border-line p-3.5";
  const small = "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-medium transition hover:border-line-strong hover:bg-hover";
  return (
    <section aria-labelledby="li-kit-h" className="flex flex-col gap-2.5 border-t border-line pt-4">
      <div>
        <h3 id="li-kit-h" className="text-[15px] font-semibold">Put it on LinkedIn</h3>
        <p className="mt-0.5 text-[13px] leading-snug text-muted">Your profile says what you did. This link shows who saw it. Each one opens this page.</p>
      </div>
      <div className={row}>
        <p className="text-[13px]"><span className="font-medium">Licenses &amp; certifications</span><span className="text-muted">: filled in for you, issued by Brazework{signedAt ? ", dated when it was signed" : ""}, with Show credential linking here.</span></p>
        <a href={linkedinAddUrl(site, id, title, { signedAt })} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center justify-center rounded-lg bg-accent px-3.5 text-sm font-medium text-on-accent transition hover:opacity-90">Add to LinkedIn</a>
      </div>
      <div className={row}>
        <p className="text-[13px]"><span className="font-medium">Under the job, school or project</span><span className="text-muted">: shows the proof right where the work happened.</span></p>
        <button type="button" onClick={() => { navigator.clipboard?.writeText(link).then(() => setCopied(true)).catch(() => {}); }} className={small}>{copied ? "Link copied" : "Copy the link for LinkedIn"}</button>
        <ol className="list-decimal space-y-0.5 pl-5 text-[12.5px] leading-snug text-muted">
          <li>On your LinkedIn profile, edit the job, school or project this belongs to.</li>
          <li>Choose Add media, then Add a link, and paste.</li>
          <li>Save. LinkedIn shows the result and who verified it.</li>
        </ol>
      </div>
      <a href={linkedinShareUrl(link)} target="_blank" rel="noopener noreferrer" className={small}>Post about it on LinkedIn</a>
      <p className="text-xs text-faint">You save each one on LinkedIn yourself. Nothing is posted for you.</p>
    </section>
  );
}
