"use client";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { TOOL_LABEL, type Proposal, type Segment } from "@/lib/copilot-agent";
import { ProposalCard } from "@/components/copilot/proposal-card";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { richBlocks, splitNext, type Inline } from "@/lib/copilot-text";

// Torch's answer as it streams (redesign 2026-11). Three things keep it smooth:
// - Order: text and cards render in the order they arrived, so a card never gets pushed down by
//   words arriving above it.
// - Pace: the network delivers text in bursts. useReveal shows it at an even pace that catches up
//   with the backlog (a few frames for a burst), instead of jumping a paragraph at a time.
// - Shape: the reply takes its full width from the first word, so lines don't reflow sideways as it
//   grows, and the caret, dots and cards are all the height they end at.

// How many characters to show: grows toward `total` each frame, faster the further behind it is.
// An answer that is already finished when it mounts (a saved chat) shows at once.
export function useReveal(total: number, live: boolean): number {
  const reduce = useReducedMotion();
  const [n, setN] = useState(live ? 0 : total);
  const shown = useRef(n);
  const goal = useRef(total);
  const raf = useRef(0);
  const on = useRef(false);
  useEffect(() => {
    goal.current = total;
    // Back on a page where this answer had already finished: it's simply there.
    if (!on.current && !live) { shown.current = total; setN(total); }
    on.current = true;
    if (raf.current) return;
    const tick = () => {
      const g = goal.current, c = shown.current;
      if (c === g) { raf.current = 0; return; }
      const next = c > g ? g : Math.min(g, c + Math.max(2, Math.ceil((g - c) / 5)));
      shown.current = next;
      setN(next);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, [total, live]);
  // Cancelling also clears the handle. In development React mounts, unmounts and mounts again: with the
  // old handle left in place the loop above thought a frame was still coming, never asked for another,
  // and a live answer stayed blank under `npm run dev`.
  useEffect(() => () => { cancelAnimationFrame(raf.current); raf.current = 0; on.current = false; }, []);
  return reduce ? total : Math.min(n, total);
}

const textOf = (segs: Segment[]) => segs.reduce((n, s) => n + (s.type === "text" ? s.text.length : 0), 0);

export function EmberReply({ text, proposals = [], segments, live, inline = false, bubble, cardProps }: {
  text: string;
  proposals?: Proposal[];
  segments?: Segment[];
  live: boolean;
  inline?: boolean;
  /** In a chat: the class of the bubble each run of words sits in; cards stand on their own between them. */
  bubble?: string;
  cardProps?: Partial<React.ComponentProps<typeof ProposalCard>>;
}) {
  // A saved chat has no segments: its text, then its cards.
  const segs: Segment[] = segments?.length ? segments : [...(text ? [{ type: "text" as const, text }] : []), ...proposals.map((p) => ({ type: "proposal" as const, proposal: p }))];
  const total = textOf(segs);
  const n = useReveal(total, live);
  const revealing = live || n < total;

  let budget = n;
  const out: React.ReactNode[] = [];
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (s.type === "text") {
      if (budget <= 0 && i > 0) break;
      const part = s.text.slice(0, Math.max(0, budget));
      budget -= s.text.length;
      // Rich turns Brazework links into links and hides Torch's trailing "next" marker.
      const words = <Rich key={`t${i}`} text={part} />, last = revealing && (budget < 0 || i === segs.length - 1);
      if (!bubble) out.push(words); else if (splitNext(part).text.trim()) out.push(<div key={`t${i}`} className={bubble}>{words}{last && <span aria-hidden="true" className="ember-caret" />}</div>);
      if (budget < 0) break;
    } else {
      if (budget < 0) break;
      out.push(
        <motion.div key={s.proposal.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }} className="whitespace-normal">
          <ProposalCard p={s.proposal} inline={inline} {...cardProps} />
        </motion.div>,
      );
    }
  }
  return (
    <div className="w-full min-w-0">
      {out}
      {!bubble && revealing && total > 0 && <span aria-hidden="true" className="ember-caret" />}
    </div>
  );
}

// Torch's answer as text (BRA-66): paragraphs, lists and **bold** from its light formatting, links to
// clubs, events, people, projects and posts on Brazework, and https links that open in a new tab.
// Everything else stays text. Parsing is lib/copilot-text.ts richBlocks (unit-tested).
function Inlines({ parts }: { parts: Inline[] }) {
  return <>{parts.map((p, i) => p.t === "bold" ? <strong key={i} className="font-semibold text-text">{p.v}</strong>
    : p.t === "link" ? (p.external
      ? <a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow" className="font-medium wrap-anywhere text-text underline underline-offset-4">{p.label}</a>
      : <Link key={i} href={p.href} className="font-medium text-accent underline underline-offset-4">{p.label} →</Link>)
    : <span key={i}>{p.v}</span>)}</>;
}

export function Rich({ text: raw }: { text: string }) {
  const blocks = richBlocks(splitNext(raw).text);
  return (
    <div className="whitespace-normal [&>*+*]:mt-3">
      {blocks.map((b, i) => b.t === "p" ? (
        <p key={i}>{b.lines.map((l, j) => <span key={j}>{j > 0 && <br />}<Inlines parts={l} /></span>)}</p>
      ) : b.t === "ul" ? (
        <ul key={i} className="list-disc space-y-1 pl-5 marker:text-faint">{b.items.map((it, j) => <li key={j}><Inlines parts={it} /></li>)}</ul>
      ) : (
        <ol key={i} start={b.start} className="list-decimal space-y-1 pl-5 marker:text-muted">{b.items.map((it, j) => <li key={j}><Inlines parts={it} /></li>)}</ol>
      ))}
    </div>
  );
}

// Waiting for the first word: three dots, one line tall, so the first word takes their place exactly.
export function Thinking({ label = "Thinking" }: { label?: string }) {
  return (
    <span role="status" aria-label={label} className="inline-flex h-[1.625em] items-center gap-1 align-middle">
      {[0, 1, 2].map((d) => <span key={d} className="ember-dot size-1.5 rounded-full bg-brand" style={{ animationDelay: `${d * 0.15}s` }} />)}
    </span>
  );
}

// Which lookups Torch ran for an answer: a live chip while it works, then "Checked: …".
export function Lookups({ tools, live }: { tools?: string[]; live: boolean }) {
  if (!tools?.length) return null;
  const last = tools[tools.length - 1], lookups = tools.filter((t) => !t.startsWith("propose_"));
  return (
    <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs whitespace-normal">
      {live ? <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-muted"><Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />{TOOL_LABEL[last]?.doing ?? "Looking things up"}…</span>
        // Drafts show as cards, so "Checked" lists only what was looked up.
        : lookups.length > 0 && <span className="text-faint">Checked: {[...new Set(lookups.map((t) => TOOL_LABEL[t]?.done ?? t))].join(" · ")}</span>}
    </div>
  );
}
