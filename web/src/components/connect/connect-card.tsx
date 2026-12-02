"use client";

import { Check, Copy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/forge";
import { ASSISTANTS, claudeCodeSignIn, cursorLink, setupPrompt, vscodeLink } from "@/lib/tool-setup";

// Add Brazework to Claude (the landing page's Connect section and /ai): the connector address with a
// copy button and the three steps in Claude, then one tap for the editors. Everything here is the
// one-click sign-in (lib/mcp-oauth.ts), so no token is shown or needed. `on`: whether a founder has
// switched sign-in on in Supabase (null while it's being checked). Until then, the card says so and
// points to the token path in Settings, so nobody follows steps that can't work yet. Drawn raised like
// the app's panels (BRA-44): recessed wells for what you copy, lit numbers for the steps.

export function ConnectCard({ endpoint, on, className }: { endpoint: string; on: boolean | null; className?: string }) {
  const ready = on !== false;
  return (
    <div className={cn("panel-raised min-w-0 rounded-[1.25rem] p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-lg font-semibold tracking-tight">Add Brazework to Claude</h3>
        {on === false && <span className="text-sm text-faint">Sign-in opens soon</span>}
      </div>
      {ready && <AskYourAi endpoint={endpoint} />}
      {ready && <p className="mt-5 text-sm text-muted">Or add it yourself:</p>}
      <ol className="mt-4 flex flex-col gap-2.5 text-[15px] text-text-2">
        <Step n={1}>In Claude (the desktop app or claude.ai), open <b className="font-medium text-text">Settings → Connectors</b>.</Step>
        <Step n={2}>Choose <b className="font-medium text-text">Add custom connector</b>, name it Brazework, and paste this address:</Step>
      </ol>
      <div className="field-well mt-3 flex min-w-0 items-center gap-2 rounded-xl py-1.5 pr-1.5 pl-3">
        <code className="min-w-0 flex-1 truncate font-mono text-sm text-text" title={endpoint}>{endpoint}</code>
        <CopyButton text={endpoint} label="Copy address" />
      </div>
      <ol start={3} className="mt-3 text-[15px] text-text-2">
        <Step n={3}>Choose <b className="font-medium text-text">Connect</b> and log in to Brazework. Then ask: &ldquo;put what I finished today on my record.&rdquo;</Step>
      </ol>

      {ready ? (
        <div className="mt-6 border-t border-line pt-5">
          <p className="text-sm text-muted">Coding? One tap adds it to your editor; it asks you to log in the first time.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={cursorLink(endpoint)} className="inline-flex h-10 items-center rounded-lg border border-line bg-surface px-4 text-sm font-medium transition hover:bg-hover">Add to Cursor</a>
            <a href={vscodeLink(endpoint)} className="inline-flex h-10 items-center rounded-lg border border-line bg-surface px-4 text-sm font-medium transition hover:bg-hover">Add to VS Code</a>
          </div>
          <div className="field-well mt-3 flex min-w-0 items-center gap-2 rounded-xl py-1.5 pr-1.5 pl-3">
            <code className="min-w-0 flex-1 truncate font-mono text-xs text-text-2" title={claudeCodeSignIn(endpoint)}><span className="text-faint select-none">Claude Code $ </span>{claudeCodeSignIn(endpoint)}</code>
            <CopyButton text={claudeCodeSignIn(endpoint)} label="Copy command" />
          </div>
        </div>
      ) : (
        <p className="mt-5 rounded-xl bg-surface-2 px-4 py-3 text-sm text-muted">
          One-click sign-in isn&apos;t switched on yet. Until it is, make an account and connect with a token from{" "}
          <Link href="/settings/tools" className="font-medium text-text underline-offset-4 hover:underline">Settings → Your tools</Link>: Claude Code, Cursor, VS Code, Codex, Windsurf and Zed each get the exact command or link.
        </p>
      )}
    </div>
  );
}

// The quickest way in: one tap opens the assistant with a prompt that walks the person through adding
// Brazework there and then shows them their record (lib/tool-setup.ts setupPrompt). Every button also
// copies the prompt, because not every assistant fills its box from a link; the line under them says
// to paste it if the box is empty. The prompt itself is one tap away, so nobody sends what they
// haven't read.
function AskYourAi({ endpoint }: { endpoint: string }) {
  const prompt = setupPrompt(endpoint);
  const [said, setSaid] = useState("");
  const copy = async (then: string) => {
    try { await navigator.clipboard.writeText(prompt); setSaid(then); } catch { setSaid("Couldn't copy it here. Open \u201cRead the prompt\u201d below and copy it from there."); }
  };
  return (
    <section aria-label="Ask your AI to set it up" className="mt-4 rounded-xl border border-brand/25 bg-brand-soft/40 p-4">
      <p className="text-[15px] font-medium text-text">Quickest: ask your AI to set it up</p>
      <p className="mt-0.5 text-sm text-muted">It walks you through connecting, shows you your record, and helps you add your first piece of work.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {ASSISTANTS.map((a, i) => (
          <a key={a.id} href={a.open(prompt)} target="_blank" rel="noopener noreferrer" onClick={() => void copy(`Prompt copied, and ${a.name} is opening. If its box is empty, paste it.`)}
            className={cn("inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium transition active:scale-[0.98]", i === 0 ? "bg-text text-surface hover:opacity-90" : "border border-line bg-surface hover:bg-hover")}>Ask {a.name}</a>
        ))}
        <button type="button" onClick={() => void copy("Prompt copied. Paste it into Codex, Cursor or any assistant.")}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-4 text-sm font-medium transition hover:bg-hover active:scale-[0.98]"><Copy className="size-3.5" /> Copy the prompt</button>
      </div>
      {said && <p role="status" className="mt-2 text-xs text-text-2">{said}</p>}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted underline-offset-4 hover:text-text hover:underline">Read the prompt</summary>
        <pre className="mt-2 max-h-64 overflow-auto rounded-lg border border-line bg-surface p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-text-2">{prompt}</pre>
      </details>
    </section>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className="gem size-6 rounded-full text-xs font-semibold tabular-nums">{n}</span>
      <span className="min-w-0 pt-0.5">{children}</span>
    </li>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <button
      type="button"
      aria-label={label}
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setState("copied"); } catch { setState("failed"); }
        setTimeout(() => setState("idle"), 1600);
      }}
      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-surface px-3 text-xs font-medium text-text shadow-sm ring-1 ring-line transition hover:bg-hover active:scale-95"
    >
      {state === "copied" ? <><Check className="size-3.5 text-ok" /> Copied</> : <><Copy className="size-3.5" /> {state === "failed" ? "Select and copy" : "Copy"}</>}
    </button>
  );
}
