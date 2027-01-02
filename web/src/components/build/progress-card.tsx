"use client";
import { Check, FileText, GitCommitHorizontal, GitMerge, Link2, Tag, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cameFrom, joined, plainTitle, progressOf, wordsFor, type ProgressItem } from "@/lib/build-workspace";
import { decideProgress } from "@/lib/build-workspace-actions";
import { dismissDraft, type ToolDraft } from "@/lib/tool-drafts";
import "./build.css";

const ICON: Record<string, typeof GitMerge> = { push: GitCommitHorizontal, pr_merged: GitMerge, release: Tag, link: Link2 };
type Line = { k: "next" | "broke" | "decided" | "plan"; text: string };
const NAME: Record<Line["k"], string> = { next: "Next step", broke: "Still broken", decided: "Decided", plan: "Plan" };

/** Where the words came from, to open and check. */
const from = (items: ProgressItem[]) => { const git = items.filter((i) => ["push", "pr_merged", "release"].includes(i.kind)).length, links = items.filter((i) => i.kind === "link").length, files = items.length - git - links; return joined([...(git ? [`${git} ${git === 1 ? "change" : "changes"} on GitHub`] : []), ...(links ? [`${links} ${links === 1 ? "link" : "links"}`] : []), ...(files ? [`${files} ${files === 1 ? "file" : "files"}`] : [])]); };

/** What happened since last time, gathered or sent in by an AI tool, waiting for its owner (supabase/build-workspace.sql).
 *  One tap puts it on the log. Another keeps it between the people building it. Nobody else sees it before that. */
export function ProgressCard({ draft, photos = {}, isPrivate = false, showProject = false }: { draft: ToolDraft; /** Its pictures, by file id. */ photos?: Record<number, string>; isPrivate?: boolean; showProject?: boolean }) {
  const router = useRouter();
  const p = progressOf(draft.payload), made = wordsFor(p.items);
  // More work can land while it waits: until they change the words, the words follow it.
  const [typed, setTyped] = useState<string | null>(null), body = typed ?? (p.body || made);
  const lines: Line[] = [...(p.next ? [{ k: "next" as const, text: p.next }] : []), ...p.broke.map((text) => ({ k: "broke" as const, text })), ...p.decided.map((text) => ({ k: "decided" as const, text })), ...p.plan.map((text) => ({ k: "plan" as const, text }))];
  const [off, setOff] = useState<Set<string>>(new Set()), [done, setDone] = useState<{ text: string; url?: string; gone?: boolean } | null>(null), [bad, setBad] = useState(""), [busy, go] = useTransition();
  const key = (l: Line) => `${l.k}:${l.text}`, on = lines.filter((l) => !off.has(key(l))), all = (k: Line["k"]) => on.filter((l) => l.k === k).map((l) => l.text);
  const settle = () => setTimeout(() => router.refresh(), 1500);
  const decide = (share: boolean) => go(async () => {
    setBad("");
    const r = await decideProgress(draft.id, body, { next: all("next")[0] ?? "", broke: all("broke"), decided: all("decided"), plan: all("plan") }, share);
    if (!r.ok) return setBad(r.message);
    setDone({ text: r.message, url: r.url }); settle();
  });
  const away = () => go(async () => { setBad(""); const r = await dismissDraft(draft.id); if (!r.ok) return setBad(r.message); setDone({ text: "Put away. It won't come back.", gone: true }); settle(); });
  const pics = p.items.filter((i) => i.file && photos[i.file]), rest = p.items.filter((i) => !(i.file && photos[i.file]));
  const row = (i: ProgressItem, n: number) => { const Icon = ICON[i.kind] ?? FileText, t = plainTitle(i) ?? i.title; return <li key={n}><Icon aria-hidden="true" />{i.url ? <a href={i.url} target="_blank" rel="noopener noreferrer nofollow">{t}</a> : <span>{t}</span>}</li>; };

  if (done) return <article className="bp pane bp-done" data-gone={done.gone || undefined}><p role="status"><i aria-hidden="true">{done.gone ? <X /> : <Check />}</i>{done.text}{done.url && showProject && <Link href={done.url}>See it</Link>}</p></article>;
  return (
    <article className="bp pane" aria-label={`Draft for ${p.project_title}`}>
      <header><h3>{p.assisted ? "Here's where you got to" : "Since you last logged"}</h3><p><b data-ai={p.assisted || undefined}>{cameFrom(draft.via, p.assisted)}</b>{showProject && <Link href={`/projects/${p.project_id}`}>{p.project_title}</Link>}<span>Only you see this</span></p></header>
      {pics.length > 0 && <ul className="bp-pics">{pics.slice(0, 6).map((i) => <li key={i.file}><Image src={photos[i.file!]} alt={i.title} fill unoptimized sizes="12rem" /></li>)}</ul>}
            <textarea aria-label="What goes on your log" value={body} rows={Math.min(7, Math.max(2, body.split("\n").length + Math.floor(body.length / 90)))} maxLength={3000} placeholder="What did you do?" onChange={(e) => setTyped(e.target.value)} />
      {rest.length > 0 && <details className="bp-items"><summary>{from(rest)}</summary><ul>{rest.slice(-8).reverse().map(row)}{rest.length > 8 && <li>And {rest.length - 8} more</li>}</ul></details>}
      {lines.length > 0 && <fieldset className="bp-notes"><legend>Keep in your workspace</legend>{lines.map((l) => <label key={key(l)}><input type="checkbox" checked={!off.has(key(l))} disabled={busy} onChange={() => setOff((s) => { const n = new Set(s); if (!n.delete(key(l))) n.add(key(l)); return n; })} /><span><b>{NAME[l.k]}</b>{l.text}</span></label>)}</fieldset>}
      <p className="bp-go">
        <button type="button" className="btn-ink" disabled={busy || !body.trim()} onClick={() => decide(true)}>{busy ? "Saving" : "Add to my log"}</button>
        <button type="button" disabled={busy || (!body.trim() && !on.length)} onClick={() => decide(false)}>Keep it private</button>
        <button type="button" disabled={busy} onClick={away}>Put it away</button>
      </p>
      <p className="bp-who">{isPrivate ? "Your log is private: only the people on this project see it." : "Your log is public on Brazework, and shows in your followers' feeds."}</p>
      {bad && <p role="alert" className="bw-bad">{bad}</p>}
    </article>
  );
}
