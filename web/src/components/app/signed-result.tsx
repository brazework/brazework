import { ArrowUpRight, EyeOff, GitMerge, Hourglass, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Seal } from "@/components/app/verified-seal";
import { cn } from "@/lib/forge";
import { signedOn, signerRole } from "@/lib/signed-result";

// One signed result, drawn the same way wherever it shows (BRA-100): School (the latest signature, a
// student's class result, what waits on faculty), the student's Record, and Talent. What was achieved,
// the outcome in a line, who signed it with their role and the date, and where it was signed.
// Three kinds, never mixed up:
//   signed  — a person who saw the work signed it: green seal, the signer's name in a pen hand (card).
//   backed  — GitHub shows the member made it; nobody signed it: blue, dashed, says "not signed".
//   waiting — asked, not yet signed: amber, dashed.
// Who can see it: "private" (only you / the class), "shared" (on your Record, so verified employers
// can find it). The component never decides that; the page passes what the database allows.
// No whole-card link: the title, View evidence and any actions are each their own focusable control.

export type SignedResultKind = "signed" | "backed" | "waiting";

export type SignedResultProps = {
  title: string;
  /** What happened, in a line: "Logged every minute; worst excursion 1.6 °C." */
  outcome?: string | null;
  /** The student, where the reader isn't them (School, Talent). */
  who?: string | null;
  /** The class or club it was signed in. */
  where?: string | null;
  signer?: string | null;
  role?: string | null;
  /** Signed in a class: the signer's class role reads as faculty (lib/signed-result.ts). */
  inClass?: boolean;
  /** When it was signed (or asked, for waiting). A day or a timestamp. */
  on?: string | null;
  kind?: SignedResultKind;
  /** For backed work: what GitHub shows ("PR #42 in acme/rover"). */
  backing?: string | null;
  backingHref?: string | null;
  visibility?: "private" | "shared" | null;
  /** The title's link: the project's log, the class. */
  href?: string | null;
  /** View evidence: the exact result's verify page (lib/signed-result.ts evidenceHref). */
  evidenceHref?: string | null;
  actions?: React.ReactNode;
  /** card: raised, with the signer's pen hand (a page's lead result). row: compact, for lists. */
  variant?: "card" | "row";
  /** The small line above a card's title ("Latest signed", "Your latest class result"). */
  eyebrow?: React.ReactNode;
  className?: string;
};

export function SignedResult(p: SignedResultProps) {
  const kind = p.kind ?? "signed";
  const role = signerRole(p.role, p.inClass);
  const day = signedOn(p.on);
  const card = p.variant === "card";
  const label = `${kind === "signed" ? "Signed result" : kind === "backed" ? "Backed by GitHub, not signed" : "Waiting for a signature"}: ${p.title}`;
  const linkCls = "rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text";
  // A link within the page (the Record's "#milestone-…") stays a plain anchor: the browser's own hash
  // change is what opens that project's log at the milestone (FIX-240); the router's would skip it.
  const title = !p.href ? p.title
    : p.href.startsWith("#") ? <a href={p.href} className={linkCls}>{p.title}</a>
    : <Link href={p.href} className={linkCls}>{p.title}</Link>;
  const place = [p.who, p.where].filter(Boolean).join(" · ");

  return (
    <article aria-label={label} data-kind={kind}
      className={cn(
        "relative min-w-0 rounded-2xl",
        kind === "signed" && (card ? "panel-raised p-5" : "border border-line bg-surface px-4 py-3"),
        kind === "backed" && cn("border border-dashed border-[color-mix(in_oklab,var(--info)_45%,var(--line))] bg-[color-mix(in_oklab,var(--info)_5%,var(--surface))]", card ? "p-5" : "px-4 py-3"),
        kind === "waiting" && cn("border border-dashed border-[color-mix(in_oklab,var(--wait)_50%,var(--line))] bg-[color-mix(in_oklab,var(--wait)_5%,var(--surface))]", card ? "p-5" : "px-4 py-3"),
        p.className,
      )}>
      {card && p.eyebrow && <p className="mb-3 flex items-center gap-2 text-[12px] text-muted"><Mark kind={kind} size={18} />{p.eyebrow}</p>}
      <div className="flex items-start gap-3">
        {!card && <span className="mt-0.5 shrink-0"><Mark kind={kind} size={20} /></span>}
        <div className="min-w-0 flex-1">
          <h3 className={cn("font-medium tracking-[-0.01em] text-text", card ? "line-clamp-2 text-[16px] leading-snug" : "text-[14.5px] leading-snug")}>{title}</h3>
          {p.outcome && <p className={cn("mt-0.5 text-text-2", card ? "line-clamp-3 text-[13.5px]" : "line-clamp-2 text-[13px]")}>{p.outcome}</p>}
          {place && <p className="mt-1 truncate text-[12.5px] text-muted">{place}</p>}
        </div>
      </div>

      {kind === "signed" && (
        <div className={cn(card ? "mt-4 border-t border-line pt-2" : "mt-2")}>
          {card && p.signer && <p className="sig truncate text-[28px] leading-none text-text" aria-hidden="true">{p.signer}</p>}
          <p className={cn("text-[12px] text-muted", card && "mt-1.5", !card && "pl-8")}>
            Signed by <span className="font-medium text-text-2">{p.signer || "an officer"}</span>{role && <>, {role}</>}{day && <> · <time dateTime={p.on ?? undefined}>{day}</time></>}
          </p>
        </div>
      )}
      {kind === "backed" && (
        <p className={cn("mt-2 text-[12px] text-info", !card && "pl-8")}>
          <GitMerge className="mr-1 inline size-3 align-[-2px]" aria-hidden="true" />
          Backed by GitHub{p.backing ? <> · {p.backingHref ? <a href={p.backingHref} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">{p.backing}</a> : p.backing}</> : null} · not signed by a person
        </p>
      )}
      {kind === "waiting" && (
        <p className={cn("mt-2 text-[12px] text-wait", !card && "pl-8")}>
          Waiting for {p.signer ? <span className="font-medium">{p.signer}</span> : "a signature"}{day && <> · asked <time dateTime={p.on ?? undefined}>{day}</time></>}
        </p>
      )}

      {(p.visibility || p.evidenceHref || p.actions) && (
        <div className={cn("mt-3 flex flex-wrap items-center gap-2", !card && "pl-8")}>
          {p.visibility === "private" && <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11.5px] font-medium text-muted"><EyeOff className="size-3" aria-hidden="true" /> Only you can see this</span>}
          {p.visibility === "shared" && <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_oklab,var(--ok)_12%,transparent)] px-2 py-0.5 text-[11.5px] font-medium text-ok"><ShieldCheck className="size-3" aria-hidden="true" /> On your Record for verified employers</span>}
          {p.evidenceHref && (
            <Link href={p.evidenceHref} className="inline-flex h-8 items-center gap-1 rounded-full border border-line bg-surface px-3 text-[12.5px] font-medium text-text-2 transition hover:border-line-strong hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text">
              View evidence <ArrowUpRight className="size-3.5" aria-hidden="true" /><span className="sr-only"> for {p.title}</span>
            </Link>
          )}
          {p.actions}
        </div>
      )}
    </article>
  );
}

function Mark({ kind, size }: { kind: SignedResultKind; size: number }) {
  if (kind === "signed") return <Seal size={size} />;
  const cls = "grid shrink-0 place-items-center rounded-full border-2 border-dashed";
  if (kind === "backed") return <span aria-hidden="true" className={cn(cls, "border-info/60 text-info")} style={{ width: size, height: size }}><GitMerge className="size-2.5" /></span>;
  return <span aria-hidden="true" className={cn(cls, "border-wait text-wait")} style={{ width: size, height: size }}><Hourglass className="size-2.5" /></span>;
}

/** The note under private class work, so nobody wonders who else sees it. */
export function PrivateNote({ children }: { children: React.ReactNode }) {
  return <p className="inline-flex items-center gap-1.5 text-[12px] text-faint"><Lock className="size-3.5" aria-hidden="true" /> {children}</p>;
}
