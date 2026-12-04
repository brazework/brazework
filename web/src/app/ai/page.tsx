import { ArrowRight, Check, ChevronDown, PenLine, ShieldCheck, Sparkles, Terminal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Gem } from "@/components/app/gem";
import { ConnectSlot } from "@/components/connect/connect-live";
import { Footer } from "@/components/landing/closing";
import { Nav } from "@/components/landing/nav";
import { H2 } from "@/components/landing/sections";
import { ThemeChrome } from "@/components/theme-chrome";
import { ASSISTANTS, COMMANDS, FIELDS, FLOW, FOR_EVERYONE, RULES, toolGroups } from "@/lib/ai-guide";
import { OpenOnHash } from "./open-on-hash";

export const metadata: Metadata = {
  title: "Connect your AI",
  description: "Connect Claude, Cursor, VS Code and other AI assistants to Brazework. Your AI drafts the record of what you built from the tools you already use, you approve it, and someone who saw the work signs it. Guides for 20 fields.",
  alternates: { canonical: "/ai" },
};

// /ai: the public guide to connecting your AI (docs/mcp-workflows.md has the long version). Readable
// signed out and by search engines, so a visitor can see what it does before signing up. Everything on
// it comes from the code's own lists (lib/ai-guide.ts): a tool or prompt the server gains shows up here.
// Static, apart from one small part that says whether one-click sign-in is switched on yet.
//
// Final touch-up (2026-12-01): condensed, and drawn the way the landing page and the app are. The
// landing's hero light and type, and the app's raised panels and lit icon tiles (globals.css
// panel-raised, components/app/gem.tsx). The full tool list and each field's detail fold away until
// asked for; a field's chip opens its card (open-on-hash.tsx).

const STEP_ICONS = [Sparkles, Check, PenLine];
const H3 = "text-[1.375rem] font-semibold tracking-[-0.02em] sm:text-2xl";

export default function AiGuidePage() {
  const groups = toolGroups();
  const toolCount = groups.reduce((n, g) => n + g.tools.length, 0);
  return (
    <div className="landing min-h-dvh">
      <ThemeChrome landing />
      <Nav />
      <OpenOnHash />

      <main>
        {/* The promise, and the loop in three raised steps beside it. */}
        <section aria-labelledby="ai-h" className="relative isolate overflow-hidden">
          <div aria-hidden="true" className="hero-glow pointer-events-none absolute inset-0 -z-10" />
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-5 pt-[calc(env(safe-area-inset-top)+7.5rem)] pb-14 sm:px-6 sm:pt-36 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-14 lg:pb-20">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-3 py-1 text-xs text-text-2"><span aria-hidden="true" className="size-1.5 rounded-full bg-brand" /> Works with Claude, ChatGPT, Cursor and more</p>
              <h1 id="ai-h" className="mt-6 text-[clamp(2.5rem,7.5vw,4.25rem)] leading-[0.98] font-semibold tracking-[-0.05em] text-balance">Your AI fills in your record. <span className="text-brand">People who saw it sign it.</span></h1>
              <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-muted">Ask in plain words, like &ldquo;put the analysis I finished on my record&rdquo;. Your assistant drafts it with the proof from your tools, you approve it, and someone who saw the work signs it.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <a href="#setup" className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl bg-accent px-6 text-[16px] font-medium text-on-accent transition hover:opacity-90 active:scale-[0.98]">Set it up <ArrowRight className="size-4" aria-hidden="true" /></a>
                <Link href="/signup" className="inline-flex h-12 items-center justify-center rounded-xl border border-line-strong px-6 text-[16px] transition hover:bg-hover active:scale-[0.98]">Sign up free</Link>
              </div>
            </div>
            <ol aria-label="How it works" className="reveal flex flex-col gap-3">
              {FLOW.map((f, i) => {
                const Icon = STEP_ICONS[i];
                return (
                  <li key={f.title} className="panel-raised flex gap-4 rounded-2xl p-4 sm:p-5">
                    <Gem tone={i === 2 ? "ok" : i === 0 ? "brand" : "neutral"} size="lg"><Icon /></Gem>
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-faint">Step {i + 1}</p>
                      <h2 className="text-[17px] font-semibold tracking-tight">{f.title}</h2>
                      <p className="mt-1 text-[14px] leading-relaxed text-muted">{f.body}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        <div className="mx-auto flex max-w-6xl flex-col gap-16 px-5 pb-20 sm:px-6 md:gap-20 md:pb-24">
          {/* Setup: the connect card (shared with Settings → Your tools), and the token path beside it. */}
          <section id="setup" aria-labelledby="setup-h" className="reveal grid scroll-mt-24 grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
            <div>
              <h2 id="setup-h" className={H2}>Set it up in two minutes</h2>
              <p className="mt-4 text-[16px] leading-relaxed text-muted">Brazework is an MCP server, the open standard AI assistants use to connect to apps. It works with {ASSISTANTS.slice(0, -1).join(", ")} and {ASSISTANTS.at(-1)}, and with Claude on the web and desktop.</p>
              <div className="panel-raised mt-6 flex gap-3.5 rounded-2xl p-4">
                <Gem size="md"><Terminal /></Gem>
                <div className="min-w-0">
                  <h3 className="font-semibold">Or with a token</h3>
                  <p className="mt-1 text-[14px] leading-relaxed text-muted">In Brazework, open Settings → Your tools and pick your assistant: you get the exact command or link, filled in. Choose whether it can post for you or only leave drafts, and revoke it any time.</p>
                </div>
              </div>
            </div>
            <ConnectSlot />
          </section>

          {/* What to ask: the slash commands as raised tiles; every tool folds away beneath them. */}
          <section aria-labelledby="commands" className="reveal">
            <h2 id="commands" className={H2}>What to ask</h2>
            <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-muted">Plain words work. These commands run the common ones step by step; in Claude, type <kbd className="rounded bg-surface-2 px-1.5 py-0.5 font-sans text-sm">/</kbd> to see them.</p>
            <ul className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {COMMANDS.map((c) => (
                <li key={c.name} className="panel-raised flex flex-col rounded-2xl p-4">
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-semibold tracking-tight">{c.title}</span>
                    <code className="shrink-0 rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[12px] text-brand">/{c.name}</code>
                  </span>
                  <span className="mt-1.5 text-[14px] leading-relaxed text-muted">{c.body}</span>
                </li>
              ))}
            </ul>
            <details className="group panel-raised mt-3 rounded-2xl">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3.5 font-medium [&::-webkit-details-marker]:hidden">
                Everything it can do: {toolCount} tools
                <ChevronDown className="size-4 shrink-0 text-faint transition group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="grid grid-cols-1 gap-6 border-t border-line px-4 pt-4 pb-5 lg:grid-cols-2 lg:gap-10">
                {groups.map((g) => (
                  <div key={g.id}>
                    <h3 className="text-sm font-semibold">{g.title}</h3>
                    <ul className="mt-2 divide-y divide-line">
                      {g.tools.map((t) => (
                        <li key={t.name} className="py-2 text-[14px]">
                          <span className="font-medium">{t.title}</span> <code className="text-xs text-faint">{t.name}</code>
                          <span className="block leading-relaxed text-muted">{t.body}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </details>
          </section>

          {/* The rules, each on a lit green tile: proof's colour, because each is a promise kept. */}
          <section aria-labelledby="never" className="reveal">
            <h2 id="never" className={H2}>What it never does</h2>
            <ul className="mt-7 grid grid-cols-1 gap-3 md:grid-cols-2">
              {RULES.map((r) => (
                <li key={r} className="panel-raised flex items-start gap-3.5 rounded-2xl p-4">
                  <Gem tone="ok" size="md"><ShieldCheck /></Gem>
                  <span className="pt-1 text-[15px] leading-relaxed text-text-2">{r}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Your field: a chip for each, and a raised card each that opens to the tools and moments. */}
          <section aria-labelledby="fields">
            <h2 id="fields" className={H2}>Your field</h2>
            <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-muted">For each field: the tools people in it use and how your assistant reaches them, the moments worth recording, and who signs them. Pick yours.</p>
            <nav aria-label="Fields" className="mt-6 flex flex-wrap gap-2">
              {FIELDS.map((f) => <a key={f.id} href={`#${f.id}`} className="inline-flex h-9 items-center rounded-lg border border-line bg-surface px-3 text-sm text-text-2 transition hover:border-line-strong hover:text-text">{f.field}</a>)}
            </nav>
            <div className="mt-8 grid grid-cols-1 items-start gap-3 md:grid-cols-2 lg:grid-cols-3">
              {FIELDS.map((f) => (
                <section key={f.id} id={f.id} aria-labelledby={`${f.id}-h`} className="panel-raised scroll-mt-28 rounded-2xl">
                  <div className="px-4 pt-4">
                    <h3 id={`${f.id}-h`} className="text-[17px] font-semibold tracking-tight">{f.field}</h3>
                    <p className="mt-1 text-[13px] leading-snug text-muted">Signed by {f.signers}</p>
                  </div>
                  <details className="group mt-2">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 pt-1 pb-3.5 text-[13px] font-medium text-text-2 [&::-webkit-details-marker]:hidden">
                      {f.tools.length} tools and {f.moments.length} moments to record
                      <ChevronDown className="size-4 shrink-0 text-faint transition group-open:rotate-180" aria-hidden="true" />
                    </summary>
                    <div className="border-t border-line px-4 pt-3 pb-4">
                      <h4 className="font-mono text-[11px] text-faint">Tools your assistant can reach</h4>
                      <ul className="mt-1.5 flex flex-col gap-1.5 text-[14px]">
                        {f.tools.map((t) => <li key={t.name}><span className="font-medium">{t.name}</span> <span className="text-xs text-faint">{t.how}</span><span className="block text-[13px] text-muted">{t.reads}</span></li>)}
                      </ul>
                      <h4 className="mt-4 font-mono text-[11px] text-faint">Worth recording</h4>
                      <ul className="mt-1.5 flex flex-col gap-2 text-[14px]">
                        {f.moments.map((m) => <li key={m.when}><span className="text-muted">{m.when}:</span> <span className="font-medium">&ldquo;{m.example}&rdquo;</span><span className="block text-[12px] text-faint">Proof: {m.evidence}</span></li>)}
                      </ul>
                    </div>
                  </details>
                </section>
              ))}
            </div>
            <p className="mt-6 max-w-3xl text-[14px] leading-relaxed text-muted">In every field: {FOR_EVERYONE.map((t) => `${t.name} (${t.how.toLowerCase()})`).join(", ")}. Each tool is marked by who runs its server: the vendor (official), someone else (community: read it before you install it), or none, where your assistant reads the files you point it to.</p>
          </section>

          {/* The close: the landing's seam across a raised panel. */}
          <section aria-labelledby="start-h" className="reveal panel-raised relative overflow-hidden rounded-[1.25rem] p-7 sm:p-10">
            <div aria-hidden="true" className="absolute inset-x-0 top-0"><div className="seam" style={{ "--seam": 1 } as React.CSSProperties}><span className="seam-fill" /><span className="seam-head" /></div></div>
            <div className="flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 id="start-h" className={H3}>Start your record</h2>
                <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">It&apos;s free. Make an account, connect your assistant from Settings → Your tools, and ask it to get you started.</p>
              </div>
              <Link href="/signup" className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-6 text-[16px] font-medium text-on-accent transition hover:opacity-90 active:scale-[0.98] sm:w-auto">Sign up free <ArrowRight className="size-4" aria-hidden="true" /></Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
