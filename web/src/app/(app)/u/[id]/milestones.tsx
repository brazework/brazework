"use client";
import { proofSource } from "@/lib/proof-source";
import { localDay } from "@/lib/local-day";
import { ProofPicker } from "@/components/projects/proof-picker";
import { AnimatePresence, motion } from "motion/react";
import { BadgeCheck, Check, ChevronDown, Clock, ExternalLink, Eye, EyeOff, Flag, GitMerge, Loader2, Pencil, Plus, QrCode, Scale, Send, Share2, Trash2, UserRound, Users, X, XCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Celebrate } from "@/components/app/celebrate";
import { FreshSeal } from "@/components/app/fresh-seal";
import { ToolMenu } from "@/components/app/tool-menu";
import { Seal } from "@/components/app/verified-seal";
import { Button, Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { mediaUrl } from "@/lib/media";
import { anchoredMilestone, latestSigned, logFolds, logSummary, milestoneAnchor } from "@/lib/milestone-log";
import { signerNote } from "@/lib/signers";
import { LINKEDIN_PLACEHOLDER, LINKEDIN_PRIVATE, LINKEDIN_WHY } from "@/lib/linkedin";
import { addMilestone, addMilestoneEvidence, disputeMilestone, editMilestone, removeMilestone, setMilestoneVisible, setUnsignedShown, shareMilestone, type EvidenceItem, type MilestoneState } from "@/lib/milestones";
import { approvedLine, backedWhat } from "@/lib/backing";
import { proofPostText, proofUrl, shareLinks } from "@/lib/proof-card";
import { PublicLine } from "./public-line";
import { VerifyLinkDialog } from "./verify-link";
import { WelcomeNext } from "./welcome-next";
import { TorchCheck, type CheckRow } from "@/components/torch/check/torch-check";
import { submitWithoutReset } from "@/lib/submit";
import { RELATIONSHIPS } from "@/lib/vouch-email";

export type Milestone = {
  id: string; project_id: string; community_id: string | null; community_name: string; title: string; detail: string; evidence: string;
  achieved_on: string; status: "draft" | "logged" | "pending" | "verified" | "declined" | "refused" | "revoked" | "disputed"; reviewer_name: string; review_note: string;
  // With supabase/verification.sql:
  private?: boolean; revoked_reason?: string; reviewer_role?: string; reviewed_at?: string | null; escalated?: boolean;
  // With supabase/vouches.sql: "Name, Role · domain" when someone vouched instead of a club.
  vouched_by?: string;
  // With supabase/backed.sql: what GitHub backs (one row, or none).
  milestone_backings?: Backing | Backing[] | null;
  // With supabase/torch-checks.sql: what Torch saw in the evidence (one row, or none).
  torch_checks?: CheckRow | CheckRow[] | null;
  // With supabase/proof-cards.sql: when the member shared it as a public link (/p/<id>), or null.
  shared_at?: string | null;
  // With supabase/redacted-proof.sql: the one line other members see for private signed work (owner only).
  public_line?: string;
  // With supabase/verification.sql: evidence beyond the first link; with milestone-late-evidence.sql, some
  // added later, and marked when that was after it was signed (FIX-238).
  evidence_items?: EvidenceItem[];
  // With supabase/unsigned-shown.sql (BRA-112): who logged it, and whether an unsigned one shows to
  // anyone who can see the project, labeled "Not signed".
  owner_id?: string; show_unsigned?: boolean;
};
export type Backing = { kind: "commit" | "pull_request" | "release"; repo_full_name: string; ref: string; url: string; checked_at: string; approvals?: number | null; approvers?: string[] | null };
// Any proof at all: the first link, or one added after logging (evidence_items).
const hasProof = (m: Milestone) => !!m.evidence || !!m.evidence_items?.some((e) => e.url || e.path);
const backingOf = (m: Milestone): Backing | null => (Array.isArray(m.milestone_backings) ? m.milestone_backings[0] ?? null : m.milestone_backings ?? null);
// "PR #12 in bencho/test-stand": what was checked, in a few words.
// `signers`: the officers who could sign your work there (lib/signers.ts); undefined when not loaded.
export type Club = { id: string; name: string; signers?: string[] };

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

// A project's milestones as a small timeline. Others only ever see verified ones and logged ones
// GitHub backs (the database hides the rest); the owner also sees what's waiting and what was declined, with the club's note.
// `viewer`: who's looking, on a project page, where a teammate's milestone can show beside the owner's
// (BRA-112); without it (a profile, where every milestone is the profile's), `own` says it.
export function MilestoneTimeline({ items, own, projectPrivate = false, professional = false, viewer }: { items: Milestone[]; own: boolean; projectPrivate?: boolean; professional?: boolean; viewer?: string }) {
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [patch, setPatch] = useState<Record<string, Partial<Milestone>>>({});
  const [disputing, setDisputing] = useState<string | null>(null);
  const [sharing, setSharing] = useState<string | null>(null);
  const [linking, setLinking] = useState<string | null>(null);
  // Editing one that isn't signed yet (edit-milestone.sql): its words, detail and day, in place.
  const [editing, setEditing] = useState<{ id: string; title: string; detail: string; on: string } | null>(null);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [adding, setAdding] = useState<string | null>(null);
  // Asked from a "Not signed yet" row (BRA-110): its ask control stays, to say the request went out.
  const [askedHere, setAskedHere] = useState<Set<string>>(new Set());
  const [evidenceDraft, setEvidenceDraft] = useState("");
  const [addPending, startAdd] = useTransition();
  const [pending, start] = useTransition();
  const shown = items.filter((m) => !gone.has(m.id)).map((m) => ({ ...m, ...patch[m.id] }));
  // Logged by whoever's looking: only they can ask about it, add to it, show or hide it, or remove it.
  const mine = (m: Milestone) => (viewer && m.owner_id ? m.owner_id === viewer : own);
  if (!shown.length) return null;
  // More evidence after logging (FIX-238): at most 8 extra items, not while it's revoked or disputed.
  // A draft with no evidence yet gets it through its own ask control below (BRA-110), not twice.
  const canAddEvidence = (m: Milestone) => mine(m) && m.evidence_items !== undefined && m.evidence_items.length < 8 && m.status !== "revoked" && m.status !== "disputed" && !(m.status === "draft" && !hasProof(m));
  const addEvidence = (m: Milestone) => startAdd(async () => {
    const r = await addMilestoneEvidence(m.id, evidenceDraft);
    setMsg(r.message);
    if (r.ok && r.item) { setPatch((p) => ({ ...p, [m.id]: { ...p[m.id], evidence_items: [...(m.evidence_items ?? []), r.item!] } })); setAdding(null); setEvidenceDraft(""); }
  });
  const refused = (s: Milestone["status"]) => s === "declined" || s === "refused";
  const date = (at: string) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  // One result, one status line, one thing to do. The proof is under it, and every other tool is behind "⋯".
  return (
    <ol className="mt-5 flex flex-col divide-y divide-line border-y border-line">
      {msg && <li className="py-3 text-[max(13px,0.875rem)] text-muted" role="status">{msg}</li>}
      <AnimatePresence initial={false}>
        {shown.map((m) => {
          const b = m.status !== "revoked" ? backingOf(m) : null;
          const canShow = mine(m) && (m.status === "verified" || (m.status === "logged" && !!backingOf(m))) && m.private !== undefined;
          const canShare = mine(m) && m.shared_at !== undefined && (m.status === "verified" || m.status === "pending" || (m.status === "logged" && !!backingOf(m)));
          const photos = (m.evidence_items ?? []).filter((e) => e.path && e.type === "image");
          const videos = (m.evidence_items ?? []).filter((e) => e.path && e.type === "video");
          const links = (m.evidence_items ?? []).filter((e) => e.url && e.url !== m.evidence);
          const chip = "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line px-3 text-[max(12px,0.8125rem)] text-text-2 transition hover:border-line-strong hover:text-text";
          return (
          <motion.li key={m.id} id={milestoneAnchor(m.id)} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }} className="relative flex scroll-mt-24 items-start gap-3.5 py-5 has-[[data-tools-open]]:z-20">
            {/* Colour is only ever proof: the green seal is signed, blue is GitHub, a dashed ring waits. */}
            <span className="mt-px shrink-0">
              {m.status === "verified" ? <FreshSeal id={m.id} at={m.reviewed_at}><Seal size={24} /></FreshSeal>
                : m.status === "logged" && b ? <span className="grid size-6 place-items-center rounded-full bg-info text-white"><GitMerge className="size-3.5" /></span>
                : m.status === "pending" ? <span className="block size-6 rounded-full border-2 border-dashed border-wait" />
                : m.status === "disputed" ? <Scale className="size-6 p-0.5 text-muted" />
                : m.status === "draft" || m.status === "logged" ? <span className="block size-6 rounded-full border-2 border-line-strong" />
                : <XCircle className="size-6 text-danger" />}
            </span>
            <div className="min-w-0 flex-1">
              {editing?.id === m.id ? (
                <form className="flex max-w-[62ch] flex-col gap-2" onSubmit={(e) => { e.preventDefault(); const d = editing; start(async () => { const r = await editMilestone(d.id, { title: d.title, detail: d.detail, achievedOn: d.on }); setMsg(r.message); if (r.ok) setEditing(null); }); }}>
                  <input value={editing.title} maxLength={140} required aria-label="What was done" className={inputCls} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
                  <textarea value={editing.detail} maxLength={600} rows={2} aria-label="Detail" placeholder="A line of detail, if it helps" className={inputCls} onChange={(e) => setEditing({ ...editing, detail: e.target.value })} />
                  <div className="flex flex-wrap items-center gap-2"><input type="date" value={editing.on} max={localDay()} required aria-label="The day it happened" className={cn(inputCls, "w-auto")} onChange={(e) => setEditing({ ...editing, on: e.target.value })} />
                    <Button type="submit" disabled={pending}>Save</Button><Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button></div>
                </form>
              ) : <>
              <div className="text-[1.0625rem] leading-snug font-medium tracking-[-0.012em] text-pretty">{m.title}</div>
              {m.detail && <p className="mt-1 max-w-[62ch] text-[0.9375rem] leading-relaxed text-text-2">{m.detail}</p>}
              </>}
              <p className="mt-1.5 text-[max(13px,0.875rem)] leading-relaxed">
                {m.status === "verified" && m.vouched_by && <span className="font-medium text-ok">Signed by {m.vouched_by}{m.reviewed_at ? `, ${date(m.reviewed_at)}` : ""}</span>}
                {m.status === "verified" && !m.vouched_by && <span className="font-medium text-ok">Verified{m.reviewer_name ? ` by ${m.reviewer_name}` : ""}{m.reviewer_role ? ` (${m.reviewer_role})` : ""}{m.community_name && <>, {m.community_id ? <Link href={`/c/${m.community_id}`} className="hover:underline">{m.community_name}</Link> : m.community_name}</>}{m.reviewed_at ? `, ${date(m.reviewed_at)}` : ""}</span>}
                {m.status === "pending" && <span data-waiting className="font-medium text-wait">{m.community_id ? `Waiting for ${m.community_name}` : "Waiting for a signature"}</span>}
                {/* Logged with nobody asked (BRA-110). Only the owner ever sees it: visitors get signed and backed work only. */}
                {m.status === "draft" && <span data-unsigned className="text-muted">{!mine(m) ? "Not signed" : m.show_unsigned ? "Not signed yet · on your profile" : "Not signed yet · only you see it"}</span>}
                {m.status === "logged" && !b && <span className="text-muted">Logged</span>}
                {refused(m.status) && <span className="text-danger">Not verified by {m.community_name}</span>}
                {m.status === "revoked" && <span className="text-danger">Revoked by {m.community_name}</span>}
                {m.status === "disputed" && <span className="text-muted">Disputed, {m.escalated ? "with Brazework admins" : "with the club's owner"}</span>}
                {/* The day it was signed is the date that counts; anything else shows the day it happened. */}
                {!(m.status === "verified" && m.reviewed_at) && <span className="text-muted">{m.status === "logged" && b ? "" : ", "}{day(m.achieved_on)}</span>}
                {canShow && m.private && <span className="text-muted">. Only you can see this.</span>}
              </p>
              {/* Backed by data, never "verified": a different colour, the word "Backed", and what was checked. */}
              {b && (
                <a href={b.url} target="_blank" rel="noopener noreferrer" data-backed title={`Checked with GitHub on ${date(b.checked_at)}: made by this member's own GitHub account.${approvedLine(b) ? " A reviewer approved this pull request on GitHub; that isn't a signature given to Brazework." : ""}`}
                  className="mt-1 inline-block max-w-full text-[max(13px,0.875rem)] font-medium text-info hover:underline">
                  <GitMerge className="mr-1.5 inline size-4 align-[-3px]" />Backed by GitHub · {backedWhat(b)}{approvedLine(b) && <span data-approved> · {approvedLine(b)}</span>}
                </a>
              )}
              {/* Torch reads the evidence and says what it saw (torch-checks.sql). It checks; a person signs. */}
              {m.torch_checks !== undefined && m.status !== "revoked" && m.status !== "disputed" && <TorchCheck id={m.id} row={m.torch_checks} own={mine(m)} hasProof={hasProof(m)} waiting={m.status === "pending"} shots={[...photos.slice(0, 3).map((e, i) => ({ src: mediaUrl(e.path!), label: `Photo ${i + 1}` })), ...[m.evidence, ...links.map((e) => e.url!)].filter(Boolean).slice(0, 3).map((u) => ({ src: "", label: proofSource(u!)?.label ?? "Link", href: u! }))]} />}
              {refused(m.status) && m.review_note && <p className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-[max(13px,0.875rem)] text-text-2">&ldquo;{m.review_note}&rdquo;</p>}
              {m.status === "revoked" && m.revoked_reason && <p className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-[max(13px,0.875rem)] text-text-2">&ldquo;{m.revoked_reason}&rdquo;</p>}

              {/* The proof: photos as photos, everything else as a link that says what it is. */}
              {photos.length > 0 && (
                <div data-proof-media className="mt-3 flex flex-wrap gap-2">
                  {photos.slice(0, 4).map((e, i) => (
                    <a key={e.path} href={mediaUrl(e.path!)} target="_blank" rel="noopener noreferrer" aria-label={`Photo ${i + 1} of ${m.title}`} className="block overflow-hidden rounded-xl border border-line bg-surface-2">
                      <Image src={mediaUrl(e.path!)} alt="" width={288} height={224} sizes="144px" className="h-28 w-36 object-cover" />
                    </a>
                  ))}
                </div>
              )}
              {(m.evidence || videos.length > 0 || links.length > 0 || canShare) && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {canShare && <button type="button" onClick={() => setSharing(m.id)} className={cn(chip, "font-medium text-text")}><Share2 className="size-3.5" /> {m.shared_at ? "Shared · Link" : "Share"}</button>}
                  {m.evidence && <a href={m.evidence} target="_blank" rel="noopener noreferrer nofollow" className={chip}><ExternalLink className="size-3.5" /> {proofSource(m.evidence)?.label ?? "Evidence"}</a>}
                  {videos.map((e) => <a key={e.path} href={mediaUrl(e.path!)} target="_blank" rel="noopener noreferrer" className={chip}><ExternalLink className="size-3.5" /> Video</a>)}
                  {/* Anything added after it was signed says so, with the date, so nobody mistakes it for
                      what the signer saw. */}
                  {links.map((e) => (
                    <a key={e.url} href={e.url} target="_blank" rel="noopener noreferrer nofollow" data-late={e.after_signing ? "" : undefined} className={chip}>
                      <ExternalLink className="size-3.5" /> {proofSource(e.url!)?.label ?? "Evidence"}
                      {e.after_signing && <span className="text-muted">added after signing{e.added_at ? ` · ${date(e.added_at)}` : ""}</span>}
                    </a>
                  ))}
                </div>
              )}
              {/* Proof without revealing (redacted-proof.sql): one public line for private signed work. */}
              {mine(m) && m.status === "verified" && (m.private || projectPrivate) && m.public_line !== undefined && <div className="mt-3 text-[max(13px,0.875rem)]"><PublicLine id={m.id} line={m.public_line} /></div>}
              {adding === m.id && (
                <form className="mt-3 flex flex-col gap-1.5" onSubmit={(e) => { e.preventDefault(); addEvidence(m); }}>
                  <div className="flex flex-wrap gap-2">
                    <label htmlFor={`ev-${m.id}`} className="sr-only">Evidence link for {m.title}</label>
                    <input id={`ev-${m.id}`} autoFocus value={evidenceDraft} onChange={(e) => setEvidenceDraft(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setAdding(null)} maxLength={300} placeholder="github.com/you/repo, the Onshape doc, the write-up…" className={cn(inputCls, "min-w-48 flex-1")} />
                    <Button type="submit" disabled={addPending || !evidenceDraft.trim()}>{addPending && <Loader2 className="size-4 animate-spin" />} Add</Button>
                    <Button type="button" variant="ghost" onClick={() => setAdding(null)}>Cancel</Button>
                  </div>
                  {m.status === "verified" && <p className="text-[max(12px,0.8125rem)] text-muted">It&apos;s already signed: the signature stays, and this shows as added after signing.</p>}
                </form>
              )}
              {/* Whoever logged it asks, even a teammate on a project they don't own (BRA-110). */}
              {mine(m) && (m.status === "draft" || askedHere.has(m.id)) && (
                <div data-ask-later className="[&>div]:mt-3">
                  <WelcomeNext key={m.id} id={m.id} hasEvidence={hasProof(m)} student={!professional}
                    onEvidence={(url) => setPatch((p) => ({ ...p, [m.id]: { ...p[m.id], evidence: m.evidence || url } }))}
                    onSent={() => { setAskedHere((a) => new Set(a).add(m.id)); setPatch((p) => ({ ...p, [m.id]: { ...p[m.id], status: "pending" } })); }} />
                </div>
              )}
              {mine(m) && (refused(m.status) || m.status === "revoked") && (disputing === m.id ? (
                <form className="mt-3 flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await disputeMilestone(m.id, note); setMsg(r.message); if (r.ok) { setPatch((p) => ({ ...p, [m.id]: { status: "disputed", escalated: false } })); setDisputing(null); setNote(""); } }); }}>
                  <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} required placeholder="What happened? The club's owner decides first; if they disagree, Brazework admins look at it." className={cn(inputCls, "h-auto resize-none py-2")} />
                  <div className="flex gap-2"><Button type="submit">Send dispute</Button><Button type="button" variant="ghost" onClick={() => setDisputing(null)}>Cancel</Button></div>
                </form>
              ) : (
                <button type="button" onClick={() => { setDisputing(m.id); setNote(""); }} className={cn(chip, "mt-3 font-medium")}><Scale className="size-3.5" /> Dispute this</button>
              ))}
            </div>
            <ToolMenu label={`More for ${m.title}`} className="-mt-1.5 -mr-1.5" tools={[
              mine(m) && ["draft", "logged", "pending"].includes(m.status) && { label: "Edit", icon: <Pencil />, run: () => setEditing({ id: m.id, title: m.title, detail: m.detail ?? "", on: m.achieved_on.slice(0, 10) }) },
              canAddEvidence(m) && { label: "Add evidence", icon: <Plus />, run: () => { setAdding(m.id); setEvidenceDraft(""); } },
              // Résumé verify link (verify-links.sql): a public page and QR code for a signed, public milestone.
              mine(m) && m.status === "verified" && m.private === false && { label: "LinkedIn & verify link", icon: <QrCode />, run: () => setLinking(m.id) },
              canShow && { label: m.private ? "Show on profile" : "On your profile · Hide", icon: m.private ? <Eye /> : <EyeOff />, run: () => start(async () => { const r = await setMilestoneVisible(m.id, !!m.private); setMsg(r.message); if (r.ok) setPatch((p) => ({ ...p, [m.id]: { ...p[m.id], private: !m.private } })); }) },
              // Show or hide it while it isn't signed (unsigned-shown.sql); signed, the usual control takes over.
              mine(m) && (m.status === "draft" || m.status === "pending") && m.show_unsigned !== undefined && { label: m.show_unsigned ? "Hide until it's signed" : "Show it as not signed", mark: "data-unsigned-toggle", icon: m.show_unsigned ? <EyeOff /> : <Eye />, run: () => start(async () => { const r = await setUnsignedShown(m.id, !m.show_unsigned); setMsg(r.message); if (r.ok) setPatch((p) => ({ ...p, [m.id]: { ...p[m.id], show_unsigned: !m.show_unsigned, ...(m.show_unsigned ? {} : { private: false }) } })); }) },
              mine(m) && !["verified", "revoked", "disputed"].includes(m.status) && { label: "Remove milestone", danger: true, icon: <Trash2 />, run: () => { if (confirm("Remove this milestone?")) start(async () => { const r = await removeMilestone(m.id); if (r.ok) setGone((g) => new Set(g).add(m.id)); }); } },
            ]} />
          </motion.li>
          );
        })}
      </AnimatePresence>
      {linking && (() => { const m = shown.find((x) => x.id === linking); return m ? <li className="contents"><VerifyLinkDialog id={m.id} title={m.title} signedAt={m.reviewed_at ?? m.achieved_on} onClose={() => setLinking(null)} /></li> : null; })()}
      {sharing && (() => { const m = shown.find((x) => x.id === sharing); return m ? <li className="contents"><ShareProof m={m} onClose={() => setSharing(null)} onChange={(shared_at, priv) => setPatch((p) => ({ ...p, [m.id]: { ...p[m.id], shared_at, private: priv } }))} /></li> : null; })()}
    </ol>
  );
}

// A project's milestones on a profile (Linear FIX-240), folded to one line so a long build log doesn't
// push the rest of the profile down: "8 milestones · 5 signed · latest Nov 18", with the most recent
// signed one under it. The full log stays in the page while folded, so its state survives a toggle and
// print shows it. A #milestone-… link (the proof list, a share card) opens it and scrolls there.
export function MilestoneLog({ items, own, projectPrivate = false, professional = false }: { items: Milestone[]; own: boolean; projectPrivate?: boolean; professional?: boolean }) {
  const folds = logFolds(items);
  const [open, setOpen] = useState(false);
  const listId = useId();
  const ids = items.map((m) => m.id).join(",");
  useEffect(() => {
    const go = () => {
      const id = anchoredMilestone(window.location.hash);
      if (!id || !ids.split(",").includes(id)) return;
      setOpen(true);
      // After the log is shown: the browser's own jump to the anchor happened while it was hidden.
      requestAnimationFrame(() => {
        const row = document.getElementById(milestoneAnchor(id));
        const projects = row?.closest<HTMLDetailsElement>("#projects details");
        if (projects) projects.open = true;
        row?.scrollIntoView({ block: "center" });
      });
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [ids]);
  if (!items.length) return null;
  if (!folds) return <MilestoneTimeline items={items} own={own} projectPrivate={projectPrivate} professional={professional} />;
  const top = latestSigned(items);
  return (
    <div data-milestone-log className="mt-5">
      {!open && top && (
        <div data-log-latest className="flex items-start gap-3.5 border-t border-line pt-5 pb-1 print:hidden">
          <Seal size={24} className="mt-px shrink-0" />
          <div className="min-w-0">
            <p className="text-[1.0625rem] leading-snug font-medium tracking-[-0.012em] text-pretty">{top.title}</p>
            <p className="mt-1.5 text-[max(13px,0.875rem)] font-medium text-ok">{top.vouched_by ? `Signed by ${top.vouched_by.split(",")[0]}` : `Verified by ${top.reviewer_name ? `${top.reviewer_name}, ` : ""}${top.community_name}`}</p>
          </div>
        </div>
      )}
      <button type="button" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((v) => !v)}
        className="-ml-2.5 mt-2 inline-flex min-h-9 max-w-full items-center gap-2 rounded-full px-2.5 text-left text-[max(13px,0.875rem)] text-text-2 transition hover:bg-hover hover:text-text print:hidden">
        <ChevronDown aria-hidden="true" className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")} />
        <span suppressHydrationWarning>{logSummary(items, undefined, own)}</span>
        <span className="sr-only">{open ? ", hide the log" : ", show the log"}</span>
      </button>
      <div id={listId} className={cn(!open && "hidden print:block")}>
        <MilestoneTimeline items={items} own={own} projectPrivate={projectPrivate} professional={professional} />
      </div>
    </div>
  );
}

// Share one result as a public proof card: what anyone with the link sees, then the link and where to
// post it. Nothing is public until "Create link"; "Stop sharing" takes it down (supabase/proof-cards.sql).
function ShareProof({ m, onClose, onChange }: { m: Milestone; onClose: () => void; onChange: (shared_at: string | null, priv: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => { ref.current?.showModal(); }, []);
  const url = typeof window === "undefined" ? `/p/${m.id}` : proofUrl(window.location.origin, m.id);
  const b = backingOf(m);
  const text = proofPostText({ id: m.id, title: m.title, detail: m.detail, achieved_on: m.achieved_on, level: m.status === "verified" ? "signed" : m.status === "pending" ? "waiting" : "backed", project: "",
    member: { id: "", first: "", last: "", headline: "", avatar: "" },
    witness: m.status === "verified" ? { name: m.reviewer_name, role: m.reviewer_role ?? "", club: m.community_name, vouched_by: m.vouched_by ?? "", at: m.reviewed_at ?? null } : null,
    backing: b ? { kind: b.kind, repo: b.repo_full_name, ref: b.ref, url: b.url, approvals: b.approvals ?? 0, approvers: b.approvers ?? [] } : null, image: null, shared_at: "" });
  const links = shareLinks(url, text);
  const set = (on: boolean) => start(async () => { const r = await shareMilestone(m.id, on); setMsg(r.message); if (r.ok) onChange(on ? new Date().toISOString() : null, on ? false : !!m.private); });
  const btn = "inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line px-3.5 text-sm font-medium transition hover:border-line-strong hover:bg-hover";
  return (
    <dialog ref={ref} aria-label="Share this result" onCancel={(e) => { e.preventDefault(); onClose(); }} className="m-auto w-[min(480px,calc(100vw-24px))] rounded-3xl border border-line bg-surface p-0 text-text shadow-[var(--shadow)] backdrop:bg-black/60">
      <div className="flex flex-col gap-4 p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Share this result</h2>
            <p className="mt-1 text-sm text-muted">{m.title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-hover hover:text-text"><X className="size-4" /></button>
        </div>
        {!m.shared_at ? (
          <>
            <p className="text-sm leading-relaxed text-text-2">Anyone with the link sees this result, your name and headline, and {m.status === "verified" ? "who signed it" : m.status === "pending" ? "that it's waiting for a signature (once it's signed, the same link shows who signed it)" : "what GitHub checked"}. It also shows on your profile. You can stop sharing at any time.</p>
            <button type="button" disabled={pending} onClick={() => set(true)} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-[0.9375rem] font-medium text-on-accent hover:opacity-90 disabled:opacity-60">{pending ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" />} Create link</button>
          </>
        ) : (
          <>
            <div className="flex gap-2">
              <input readOnly value={url} aria-label="Link to this result" onFocus={(e) => e.currentTarget.select()} className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 text-sm" />
              <button type="button" onClick={() => { navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => {}); }} className={btn}>{copied ? "Copied" : "Copy link"}</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a href={links.linkedin} target="_blank" rel="noopener noreferrer" className={btn}>Post to LinkedIn</a>
              <a href={links.x} target="_blank" rel="noopener noreferrer" className={btn}>Post to X</a>
              <a href={`/p/${encodeURIComponent(m.id)}/opengraph-image`} download={`brazework-proof-${m.id}.png`} className={btn}>Download image</a>
              <a href={`/p/${encodeURIComponent(m.id)}`} target="_blank" rel="noopener noreferrer" className={btn}>Open the page</a>
            </div>
            <button type="button" disabled={pending} onClick={() => set(false)} className="self-start text-sm font-medium text-muted underline underline-offset-4 hover:text-text">Stop sharing</button>
          </>
        )}
        {msg && <p role="status" className="text-sm text-muted">{msg}</p>}
      </div>
    </dialog>
  );
}

const initial: MilestoneState = { ok: false, message: "" };

// "Add milestone" (BRA-82): a short guided flow in one dialog. Three numbered parts, each ticked off
// as it's filled: what happened (title, date, details), the proof (links), and who saw it (your club,
// someone who saw it, or GitHub). Beside them, on wide screens, a live preview of the card the signer
// will see and that lands on your record, drawn the way the landing page draws signed cards; on a
// phone it sits above the button. Every part stays on screen (nothing is hidden behind Next), so the
// form posts exactly the fields it always has to addMilestone (lib/milestones.ts). Once it's sent,
// the dialog says who was asked and what happens next, then closes.
// `vouches`: whether the database has vouches (supabase/vouches.sql); until then it's clubs only.
// `backing`: whether "No one yet: back it with GitHub" is on (supabase/backed.sql run, GitHub App set up).
// `professional`: a working account, so the words are a coworker, client or manager's.
// `startOpen`: the
// form opens on arrival, from Home's "Ask for a signature" (/ask, BRA-103).
const noStore = () => () => {};
export function AddMilestone({ projectId, projectTitle, clubs, vouches = false, backing = false, field, professional = false, startOpen = false, showUnsigned = false, startWith = "", startDetail = "", saw = "", label }: { /** What the button says, where "Add milestone" isn't clear enough. */ label?: string; /** Their own words for a result, already in the title: "Get it verified". */ startWith?: string; startDetail?: string; /** Who they wrote saw it: the form starts on asking them. */ saw?: string; projectId: string; projectTitle: string; clubs: Club[]; vouches?: boolean; backing?: boolean; field?: string | null; professional?: boolean; startOpen?: boolean; showUnsigned?: boolean }) {
  // Opened after the page mounts, not on the server: the form's date is the member's own day, which the
  // server (in UTC) doesn't know (BRA-106).
  const inBrowser = useSyncExternalStore(noStore, () => true, () => false);
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState(false);
  const shown = open || (startOpen && inBrowser && !closed);
  const [sent, setSent] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="relative inline-flex h-10 items-center gap-2 rounded-full border border-line-strong px-4 text-[max(13px,0.875rem)] font-medium transition hover:bg-hover">
        {sent && <Celebrate pieces={16} />}
        <Flag className="size-4" /> {label ?? (startWith ? "Get it verified" : "Add milestone")}
      </button>
      {shown && <MilestoneDialog startWith={startWith} startDetail={startDetail} saw={saw} projectId={projectId} projectTitle={projectTitle} clubs={clubs} vouches={vouches} backing={backing} field={field} professional={professional} showUnsigned={showUnsigned} onClose={() => { setOpen(false); setClosed(true); }} onSent={() => setSent(true)} />}
    </>
  );
}

// "later" (BRA-110): just log it. Saved for the member only, nobody asked, evidence optional; they ask
// someone to sign it from the milestone or /ask when they're ready.
type By = "club" | "vouch" | "data" | "later";
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

// `showUnsigned`: unsigned-shown.sql has run, so "Just log it" can show it now, as not signed (BRA-112).
function MilestoneDialog({ projectId, projectTitle, clubs, vouches, backing, field, professional, showUnsigned, startWith = "", startDetail = "", saw = "", onClose, onSent }: { startWith?: string; startDetail?: string; saw?: string; projectId: string; projectTitle: string; clubs: Club[]; vouches: boolean; backing: boolean; field?: string | null; professional: boolean; showUnsigned: boolean; onClose: () => void; onSent: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, action, pending] = useActionState(addMilestone, initial);
  // Asking stays the default: it signs best while the work is fresh. With nobody to ask, just log it.
  const [by, setBy] = useState<By>(saw && vouches ? "vouch" : clubs.length ? "club" : vouches ? "vouch" : "later");
  // Who can sign in the chosen club, said before you ask (not as an error after).
  const [clubId, setClubId] = useState(clubs[0]?.id ?? "");
  const club = clubs.find((c) => c.id === clubId);
  const note = club?.signers ? signerNote(club.name, club.signers) : null;
  const today = localDay();
  // What the preview draws, as it's typed. The inputs themselves stay uncontrolled: the form posts them.
  const [title, setTitle] = useState(startWith);
  const [when, setWhen] = useState(today);
  const [links, setLinks] = useState<string[]>([]);
  const [mediaCount, setMediaCount] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [email, setEmail] = useState("");
  const [rel, setRel] = useState<keyof typeof RELATIONSHIPS>(saw ? "other" : professional ? "manager" : "professor");
  useEffect(() => { ref.current?.showModal(); }, []);
  // Sent: say who was asked, then close on its own (or on Done).
  useEffect(() => {
    if (!state.ok) return;
    onSent();
    const t = setTimeout(onClose, 2600);
    return () => clearTimeout(t);
  }, [state.ok, onSent, onClose]);
  // A working account adds its LinkedIn link before asking a person to sign (Linear FIX-214): when
  // the server says it's missing or wrong, the field shows. Once saved, it isn't asked again.
  const askLinkedin = Boolean(state.linkedin);
  const done = state.ok;

  const later = by === "later";
  const who = by === "club" ? club?.name ?? "your club" : by === "vouch" ? (email.trim() || saw || "someone who saw it") : later ? "you" : "GitHub";
  // Just logging it: the proof can come later, so that part counts as done.
  const steps = [title.trim().length > 0, later || links.length + mediaCount > 0, later ? true : by === "club" ? !!club : by === "vouch" ? /\S+@\S+\.\S+/.test(email) : links.some((l) => /github\.com\//.test(l))];
  const ready = steps.filter(Boolean).length;
  const sendLabel = by === "club" ? "Ask for verification" : by === "data" ? "Back it with GitHub" : later ? "Log it" : "Ask them to sign";
  // "Someone else" needs vouches.
  const options: [By, string, string][] = [
    ["club", "Your club", clubs.length ? "Its officers verify it" : "You're not in one yet"],
    ...(vouches ? [["vouch", "Someone who saw it", professional ? "A coworker, client or manager" : "A professor, TA, PI or mentor"] as [By, string, string]] : []),
    ...(backing ? [["data", "Back it with GitHub", "Your own commit, merged pull request or release"] as [By, string, string]] : []),
    ["later", "Just log it", showUnsigned ? "Ask someone later. It shows as Not signed until then" : "Ask someone later. Only you see it until then"],
  ];

  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }} aria-labelledby="ms-h"
      className="ms-dialog m-auto max-h-[94dvh] w-[min(1000px,calc(100vw-20px))] overflow-y-auto rounded-[28px] border border-line bg-surface p-0 text-text shadow-[var(--shadow)] backdrop:bg-black/55 backdrop:backdrop-blur-md">
      {done ? (
        <div role="status" className="ms-sent flex flex-col items-center px-8 py-14 text-center">
          <span className="ms-sent-seal grid size-16 place-items-center rounded-full"><BadgeCheck className="size-8" aria-hidden="true" /></span>
          <h2 id="ms-h" className="mt-5 text-[1.5rem] font-[400] tracking-[-0.03em]">{by === "data" ? "Backed by GitHub" : later ? "Logged" : "Sent for signing"}</h2>
          <p className="mt-2 max-w-sm text-sm text-muted">{state.message || (by === "club" ? `${who} will see it on Home.` : `We emailed ${who} a link. They don't need an account.`)}</p>
          <p className="mt-1 text-sm text-faint">{later ? "Ask someone to sign it from the milestone, or from Ask for a signature on Home, whenever you're ready." : "It lands on your record the moment it's signed."}</p>
          <Button type="button" className="mt-6" onClick={onClose}>Done</Button>
        </div>
      ) : (
      <form onSubmit={submitWithoutReset(action)} className="grid md:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6 p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="ms-h" className="text-[1.375rem] leading-tight font-[420] tracking-[-0.03em]">{startWith ? "Get it verified" : "Add a milestone"}</h2>
              <p className="mt-1 text-sm text-muted">On <span className="font-medium text-text-2">{projectTitle}</span>. Three short parts. Someone who saw it signs, now or later.</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-hover hover:text-text"><X className="size-4" /></button>
          </div>
          <input type="hidden" name="projectId" value={projectId} />

          <Part n={1} done={steps[0]} title="What happened">
            <Field label="What happened?"><input name="title" defaultValue={startWith} maxLength={120} required autoFocus onChange={(e) => setTitle(e.target.value)} placeholder={professional ? "e.g. Cut checkout latency 38% in the March release" : "e.g. Passed load test at 3.2 g"} className={cn(inputCls, "h-12 text-[0.9688rem]")} /></Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
              <Field label="When"><input name="achievedOn" type="date" max={today} defaultValue={today} onChange={(e) => setWhen(e.target.value)} required className={inputCls} /></Field>
              <Field label="Details" hint="Numbers, conditions, who was there."><textarea name="detail" defaultValue={startDetail} maxLength={600} rows={2} className={cn(inputCls, "h-auto resize-none py-3")} /></Field>
            </div>
          </Part>

          <Part n={2} done={steps[1]} title="The proof">
            <ProofPicker field={field} label="Evidence" hint={later ? "Optional for now: add it before you ask someone to sign." : undefined} required={!later} onLinks={setLinks} uploads onMedia={(count, busy) => { setMediaCount(count); setUploading(busy); }} />
          </Part>

          <Part n={3} done={steps[2]} title="Who saw it">
            <fieldset>
              <legend className="sr-only">Who confirms it?</legend>
              <input type="hidden" name="verifyBy" value={by} />
              <div role="radiogroup" className={cn("grid grid-cols-1 gap-2", options.length > 4 ? "sm:grid-cols-3" : options.length > 3 ? "sm:grid-cols-4" : options.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
                {options.map(([id, label, hint]) => {
                  const Icon = id === "club" ? Users : id === "data" ? GitMerge : id === "later" ? Clock : UserRound;
                  return (
                    <button key={id} type="button" role="radio" aria-checked={by === id} disabled={id === "club" && !clubs.length} onClick={() => setBy(id)}
                      className={cn("ms-choice group rounded-2xl border p-3.5 text-left transition disabled:opacity-50", by === id ? "ms-choice-on border-text" : "border-line hover:border-line-strong")}>
                      <Icon className={cn("size-4", by === id ? "text-text" : "text-muted")} aria-hidden="true" />
                      <span className="mt-2 block text-sm font-medium">{label}</span>
                      <span className="mt-0.5 block text-xs leading-snug text-muted">{hint}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
            {by === "club" ? (clubs.length > 0 && (
              <Field label="Which club saw it happen?">
                <select name="communityId" required value={clubId} onChange={(e) => setClubId(e.target.value)} className={inputCls}>
                  {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                {note && (
                  <p role="status" className={cn("mt-2 rounded-xl px-3 py-2 text-xs leading-relaxed", note.ok ? "bg-surface-2 text-text-2" : "border border-[color-mix(in_oklab,var(--pro)_40%,transparent)] bg-[color-mix(in_oklab,var(--pro)_10%,transparent)] text-text")}>
                    {note.text}
                    {!note.ok && vouches && <> <button type="button" onClick={() => setBy("vouch")} className="font-medium underline underline-offset-2">Ask someone who saw it</button></>}
                  </p>
                )}
              </Field>
            )) : by === "vouch" ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto]">
                <Field label={saw ? `Email for ${saw}` : "Their email"} hint={`${professional ? "A work address" : "A university or work address"} carries the most weight; a personal one (like Gmail) works too. We email them a link; they don't need an account.`}>
                  <input name="vouchEmail" type="email" required maxLength={254} autoComplete="off" onChange={(e) => setEmail(e.target.value)} placeholder={professional ? "name@company.com" : "name@university.edu"} className={inputCls} />
                </Field>
                <Field label="They're">
                  <select name="vouchRelationship" required value={rel} onChange={(e) => setRel(e.target.value as keyof typeof RELATIONSHIPS)} className={inputCls}>
                    {Object.entries(RELATIONSHIPS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </Field>
                {askLinkedin && (
                  <div className="sm:col-span-2">
                    <Field label="Your LinkedIn profile" hint={`${LINKEDIN_WHY} ${LINKEDIN_PRIVATE}`}>
                      <input name="linkedin" type="text" inputMode="url" autoComplete="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={200} placeholder={LINKEDIN_PLACEHOLDER} className={inputCls} />
                    </Field>
                  </div>
                )}
              </div>
            ) : later ? (
              <p data-later-note className="rounded-xl bg-surface-2 px-3 py-2 text-xs leading-relaxed text-text-2">
                {showUnsigned ? <>Nobody is asked. Shown on your profile, it reads <span className="font-medium text-text">Not signed</span> until someone signs it, and it never counts as signed. Signed work</> : <>Saved to your record for you only: nobody is asked, and visitors don&apos;t see it until someone signs. Signed work</>} is what recruiters trust, so ask while they remember it{!vouches && !clubs.length && <> (<Link href="/communities?tab=discover" className="font-medium text-text underline underline-offset-2">join your club</Link> to have its officers sign)</>}.
              </p>
            ) : (
              <p className="rounded-xl bg-surface-2 px-3 py-2 text-xs leading-relaxed text-text-2">
                Paste a link to your own commit on the main branch, a merged pull request or a published release, in a repo linked to this project. We check it with GitHub; if it&apos;s yours, it shows as <span className="font-medium text-text">Backed by GitHub</span>. That isn&apos;t the same as signed: anyone reading your profile sees the difference.
              </p>
            )}
          </Part>

          {/* On a phone the preview sits here, just above the button. */}
          <div className="md:hidden"><Preview title={title} when={when} links={links} mediaCount={mediaCount} by={by} who={who} rel={RELATIONSHIPS[rel]} projectTitle={projectTitle} ready={ready === 3} /></div>

          <div className="flex flex-col gap-3 border-t border-line/70 bg-surface pt-4 pb-6 -mb-6 sticky bottom-0 z-10 sm:flex-row sm:items-center">
            <label className="flex items-center gap-2 text-sm text-text-2">
              <input type="checkbox" name="showOnProfile" defaultChecked className="size-4 accent-[var(--accent)]" />
              {later && showUnsigned ? "Show it on my profile now, as not signed" : <>Show it on my profile once it&apos;s {by === "data" ? "backed" : by === "club" ? "verified" : "signed"}</>}
            </label>
            <div className="flex justify-end gap-2 sm:ml-auto">
              <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={pending || uploading || (by === "club" && !clubs.length)}>{pending ? <Loader2 className="size-4 animate-spin" /> : later ? <Check className="size-4" /> : <Send className="size-4" />} {sendLabel}</Button>
            </div>
          </div>
          {state.message && !state.ok && <p role="alert" className="-mt-2 text-sm text-danger">{state.message}</p>}
        </div>
        {/* Beside it on wide screens: what they'll sign, as it's typed. */}
        <aside aria-label="Preview" className="ms-stage hidden border-l border-line/70 p-6 md:block">
          <div className="sticky top-6">
            <Preview title={title} when={when} links={links} mediaCount={mediaCount} by={by} who={who} rel={RELATIONSHIPS[rel]} projectTitle={projectTitle} ready={ready === 3} />
          </div>
        </aside>
      </form>
      )}
    </dialog>
  );
}

// One part of the flow: its number (a tick once it's filled), its name, then its fields.
function Part({ n, done, title, children }: { n: number; done: boolean; title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} data-done={done || undefined} className="flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <span aria-hidden="true" className={cn("grid size-6 place-items-center rounded-full text-[11px] font-semibold transition-colors duration-300", done ? "bg-ok text-white" : "border border-line-strong text-muted")}>
          {done ? <Check className="size-3.5" strokeWidth={3} /> : n}
        </span>
        <h3 className="text-[0.9375rem] font-medium tracking-[-0.01em]">{title}</h3>
      </div>
      <div className="flex flex-col gap-4 sm:pl-[34px]">{children}</div>
    </section>
  );
}

// The card the signer sees, and that lands on your record once it's signed: the result, the project
// and the day, the proof as chips, and who it waits on, with room for their hand.
function Preview({ title, when, links, mediaCount, by, who, rel, projectTitle, ready }: { title: string; when: string; links: string[]; mediaCount: number; by: By; who: string; rel: string; projectTitle: string; ready: boolean }) {
  return (
    <div>
      <p className="mb-3 text-[max(12px,0.7812rem)] text-muted">{by === "later" ? "What you'll ask someone to sign" : "What they'll sign"}</p>
      <div className={cn("ms-card rounded-2xl border border-line bg-surface p-5 transition-shadow duration-500", ready && "ms-card-ready")}>
        <p className={cn("text-[1.0625rem] leading-snug font-medium tracking-[-0.015em] text-balance", !title.trim() && "text-faint")}>{title.trim() || "What happened, in one line"}</p>
        <p className="mt-1 text-[max(12px,0.7812rem)] text-muted">{projectTitle} · {day(when || localDay())}</p>
        {links.length + mediaCount > 0 ? (
          <ul aria-label="Proof in the preview" className="mt-3 flex flex-wrap gap-1.5">
            {mediaCount > 0 && <li className="inline-flex items-center rounded-full bg-surface-2 px-2.5 py-1 text-[11.5px] text-text-2">{mediaCount === 1 ? "1 photo or video" : `${mediaCount} photos or videos`}</li>}
            {links.slice(0, 4).map((l) => <li key={l} className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-surface-2 px-2.5 py-1 text-[11.5px] text-text-2"><ExternalLink className="size-3 shrink-0" aria-hidden="true" />{hostOf(l)}</li>)}
          </ul>
        ) : <p className="mt-3 text-[11.5px] text-faint">Your proof shows here</p>}
        <div className="mt-4 flex items-center gap-2.5 border-t border-line/70 pt-3.5">
          {by === "data" ? <GitMerge className="size-5 text-muted" aria-hidden="true" /> : <span aria-hidden="true" className="size-5 shrink-0 rounded-full border-2 border-dashed border-wait" />}
          <span className="min-w-0">
            <span className="block truncate text-[max(12px,0.8125rem)] font-medium">{by === "data" ? "Checked with GitHub" : by === "later" ? "Not signed yet" : `Waiting for ${who}`}</span>
            <span className="block text-[11.5px] text-muted">{by === "club" ? "An officer signs it" : by === "vouch" ? `As ${rel}` : by === "later" ? "It reads Not signed until someone signs" : "Your own commit, pull request or release"}</span>
          </span>
        </div>
        {by !== "data" && <p aria-hidden="true" className="sig mt-3 text-[1.375rem] leading-none text-faint/60">their signature</p>}
      </div>
      <p className="mt-3 text-[11.5px] leading-relaxed text-faint">{by === "later" ? "Ask anyone who saw it, whenever you're ready: a professor, PI, mentor or your club." : by === "club" ? "Officers see it on Home and sign what they saw." : by === "vouch" ? "They get an email with this card and sign with one click. No account needed." : "Backed work reads as backed, never as signed."}</p>
    </div>
  );
}
