import { BadgeCheck, CircleHelp, FileText, Image as ImageIcon, Link2, PenLine, Users } from "lucide-react";
import { TorchMark } from "@/components/work/torch-mark";
import { cn } from "@/lib/forge";
import { LocalDay } from "./local-day";
import { RESULT_COPY, cardState, type EvidenceKind, type Receipt, type Report, type Result } from "@/lib/torch/rules";

// What Torch writes (Linear BRA-162, BRA-163): the one-page report a company reads and the receipt a
// person keeps and shares. Every line it confirms points at the evidence (E1, E2…) or the turn it rests
// on, so a reader can check it. Torch explains; a person decides.

const TONE = { ok: "bg-hover text-text border-transparent", wait: "bg-wait/10 text-wait border-wait/30", muted: "bg-surface-2 text-text-2 border-line" } as const;
const DOT = { ok: "bg-text", wait: "bg-wait", muted: "bg-faint" } as const;

export function ResultChip({ result, className }: { result: Result | null; className?: string }) {
  if (!result) return <span className={cn("inline-flex items-center rounded-full border border-line px-2.5 py-0.5 text-[max(12px,0.8125rem)] text-muted", className)}>Being written</span>;
  const c = RESULT_COPY[result];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[max(12px,0.8125rem)] font-medium", TONE[c.tone], className)} data-result={result}>
      <span className={cn("size-2 rounded-full", DOT[c.tone])} aria-hidden="true" />{c.label}
    </span>
  );
}

const Labels = ({ evidence, turns }: { evidence: string[]; turns?: number[] }) => (
  <span className="ml-1.5 inline-flex flex-wrap gap-1 align-middle">
    {evidence.map((l) => <a key={l} href={`#ev-${l}`} className="rounded bg-surface-2 px-1.5 py-px font-mono text-[11px] text-text-2 hover:text-text">{l}</a>)}
    {(turns ?? []).slice(0, 4).map((n) => <a key={n} href={`#turn-${n}`} className="rounded bg-surface-2 px-1.5 py-px font-mono text-[11px] text-faint hover:text-text">#{n}</a>)}
  </span>
);

const KIND_ICON: Record<EvidenceKind, typeof FileText> = {
  decision: PenLine, number: PenLine, problem: PenLine, statement: PenLine, file: FileText, photo: ImageIcon, link: Link2, milestone: Users,
};

export function EvidenceList({ items }: { items: { label: string; kind: EvidenceKind; summary: string; location?: string }[] }) {
  if (!items.length) return null;
  return (
    <ul className="flex flex-col gap-2">
      {items.map((e) => {
        const Icon = KIND_ICON[e.kind] ?? FileText;
        return (
          <li key={e.label} id={`ev-${e.label}`} className="flex scroll-mt-24 gap-3 rounded-lg border border-line px-3 py-2.5 text-sm target:border-accent">
            <span className="mt-px font-mono text-[max(12px,0.75rem)] font-medium text-text-2">{e.label}</span>
            <Icon className="mt-0.5 size-4 shrink-0 text-faint" aria-hidden="true" />
            <span className="min-w-0 text-text-2">{e.summary}{e.location ? <span className="mt-0.5 block text-xs text-faint">{e.location}</span> : null}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** What the brief rests on: what they explained, what they didn't, and where each line came from. The two
 *  questions stand above it (brief-view.tsx). Older reports have no brief, so they keep their one-line asks. */
export function ReportView({ report, evidence, turns, described }: {
  report: Partial<Report>; evidence: { label: string; kind: EvidenceKind; summary: string; location: string }[];
  turns: { seq: number; speaker: string; kind: string; body: string }[]; described: boolean;
}) {
  const reviewed = (report as { reviewed?: { decision: string; result?: Result } }).reviewed;
  // A person's decision replaces Torch's.
  const result = reviewed?.result ?? report.result ?? null, waiting = result === "not_judged";
  return (
    <article className="lift @container flex flex-col gap-7 p-6 sm:p-8" data-testid="torch-report">
      <div>
        <div className="flex flex-wrap items-center gap-2"><ResultChip result={result} />{described && <span className="rounded-full border border-line px-2.5 py-0.5 text-[max(12px,0.8125rem)] text-muted">Described, not uploaded</span>}</div>
        <h2 className="mt-3 text-[1.35rem] font-[430] tracking-[-0.025em]">What this is based on</h2>
        <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-text-2">{reviewed?.result ? RESULT_COPY[reviewed.result].line : report.summary}</p>
        {reviewed && <p className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-sm text-text-2"><BadgeCheck className="mr-1.5 inline size-4 text-ok" aria-hidden="true" />A person at Brazework reviewed this: {reviewed.decision}</p>}
      </div>
      {(!!report.confirmed?.length || !!report.doubts?.length) && (
        // Side by side only when the section itself is wide enough, whatever the window is.
        <div className="grid gap-x-8 gap-y-6 @xl:grid-cols-2">
          <Lines title="Explained to Torch" items={report.confirmed} empty="Nothing was explained clearly enough." icon={<BadgeCheck className="mt-0.5 size-4 shrink-0 text-text" aria-hidden="true" />} />
          <Lines title="Still unclear" items={report.doubts} empty="Nothing. All three answers were clear." icon={<CircleHelp className="mt-0.5 size-4 shrink-0 text-wait" aria-hidden="true" />} />
        </div>
      )}
      {!report.brief && !!report.ask_next?.length && (
        <section aria-label="What to ask next" className="well">
          <h3 className="text-[0.9375rem] font-medium text-text">What to ask in your interview</h3>
          <ul className="mt-2 list-disc pl-5 text-sm text-text-2">{report.ask_next.map((a) => <li key={a}>{a}</li>)}</ul>
        </section>
      )}
      <details className="border-t border-line pt-5">
        <summary className="cursor-pointer text-[0.9375rem] font-medium">What they shared</summary>
        <div className="mt-3"><EvidenceList items={evidence} /></div>
      </details>
      {!!turns.length && (
        <details open={waiting} className="border-t border-line pt-5">
          <summary className="cursor-pointer text-[0.9375rem] font-medium">The conversation with Torch</summary>
          <ol className="mt-3 flex flex-col gap-3">
            {turns.map((t) => <li key={t.seq} id={`turn-${t.seq}`} className="scroll-mt-24 whitespace-pre-line text-[0.9375rem] leading-relaxed"><span className="text-[max(12px,0.8125rem)] text-muted">{t.speaker === "torch" ? "Torch" : "Candidate"} <span className="font-mono text-[11px]">#{t.seq}</span></span><p className={t.speaker === "torch" ? "font-medium" : "text-text-2"}>{t.body}</p></li>)}
          </ol>
        </details>
      )}
      <p className="text-[max(12px,0.8125rem)] text-muted">{waiting ? "Nobody has judged these answers yet. You can read them yourself. " : ""}Torch is AI. It can read what someone shares, but it can&apos;t prove the work is theirs, so the questions you ask in person are the real test. Torch prepares. People decide.</p>
    </article>
  );
}

const Lines = ({ title, items, empty, icon }: { title: string; items?: Report["confirmed"]; empty: string; icon: React.ReactNode }) => (
  <section aria-label={title}>
    <h3 className="text-[0.9375rem] font-medium">{title}</h3>
    {items?.length ? <ul className="mt-2.5 flex flex-col gap-2.5">{items.map((c, i) => <li key={i} className="flex gap-2 text-[0.9375rem] leading-snug">{icon}<span>{c.claim}<Labels evidence={c.evidence} turns={c.turns} /></span></li>)}</ul>
      : <p className="mt-2 text-sm text-muted">{empty}</p>}
  </section>
);

/** Where a card stands, for its owner's list: never a grade. */
export function CardChip({ result }: { result: Result | null }) {
  const s = result ? cardState(result) : null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[max(12px,0.8125rem)] font-medium", TONE[s === "ready" ? "ok" : "muted"])}>
      <span className={cn("size-2 rounded-full", DOT[s === "ready" ? "ok" : "muted"])} aria-hidden="true" />
      {s === "ready" ? "Ready to send" : s === "none" ? "No card this time" : s === "waiting" ? "Not judged yet" : "Being written"}
    </span>
  );
}

/** The card a person keeps and shares: what it was, what they explained clearly, and Torch's check where a
 *  person's signature would be. It says that's all it lists, on every card, so nobody reads it as the whole
 *  interview. Torch isn't a person, so it is printed, never signed in the pen hand. The evidence is one press
 *  away. `bare` drops the sheet when the card already sits on one. */
export function ReceiptCard({ receipt, result, bare = false }: { receipt: Partial<Receipt>; result: Result | null; bare?: boolean }) {
  const waiting = cardState(result) === "waiting", lines = receipt.confirmed ?? [];
  const byPerson = !waiting && !lines.length; // Torch couldn't judge it, so a person did, without a list
  return (
    <article className={bare ? "rounded-[1.25rem] border border-line bg-surface p-5 sm:p-6" : "torch-sheet"} data-testid="torch-receipt">
      <p className="text-[max(12px,0.8438rem)] text-muted">{receipt.field}{receipt.club ? `, verified by ${receipt.club}` : ""}</p>
      <h2 className="torch-h mt-4 break-words">{receipt.headline}</h2>
      {!!receipt.skills?.length && <p className="mt-1.5 text-[max(13px,0.875rem)] text-muted">{receipt.skills.join(" · ")}</p>}
      <section className="mt-6" aria-label="What they explained">
        {waiting ? <p className="text-[0.9375rem] leading-relaxed text-text-2">A person at Brazework will read the interview first.</p>
          : byPerson ? <p className="text-[0.9375rem] leading-relaxed text-text-2">A person at Brazework read the whole interview. This card doesn&apos;t list each part, so ask about the work when you meet.</p>
          : <ul className="flex flex-col gap-3">{lines.map((c) => <li key={c} className="flex gap-2.5 text-[0.9688rem] leading-snug"><BadgeCheck className="mt-0.5 size-[18px] shrink-0 text-text" aria-hidden="true" /><span>{c}</span></li>)}</ul>}
      </section>
      <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1 border-t-[1.5px] border-text pt-4">
        <TorchMark size={26} />
        <span className="text-[1rem] font-[450] tracking-[-0.01em]">{waiting ? "Interviewed by Torch, not judged yet" : byPerson ? "Interviewed by Torch, read by a person" : "Explained to Torch"}</span>
        <span className="text-[max(12px,0.8125rem)] text-muted sm:ml-auto"><LocalDay at={receipt.at} day={receipt.date} /></span>
      </div>
      {!waiting && !byPerson && <p className="mt-2 text-[max(12px,0.8125rem)] text-muted">Lists only what they explained clearly. Ask about the rest when you meet.</p>}
      {receipt.described_only && <p className="mt-2 text-[max(12px,0.8125rem)] text-muted">Described, not uploaded.</p>}
      {!!receipt.evidence?.length && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-muted">{waiting ? "What you shared" : "What this is based on"}</summary>
          <div className="mt-3"><EvidenceList items={receipt.evidence} /></div>
          {!waiting && <p className="mt-3 text-[max(12px,0.8125rem)] leading-relaxed text-muted">Torch is AI. It asked three questions about this work and wrote down only what the answers showed. It never scores or ranks anyone.</p>}
        </details>
      )}
    </article>
  );
}
