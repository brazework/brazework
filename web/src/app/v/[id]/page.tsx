import { WorkVideo } from "@/components/work/work-video";
import type { Metadata } from "next";
import { AlertTriangle, BadgeCheck, ExternalLink, GitCommit, Link2, Lock, ShieldX } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { QrCode } from "@/components/qr-code";
import { Logo } from "@/components/ui";
import { TorchMark } from "@/components/work/torch-mark";
import { env } from "@/lib/env";
import { dbFeatures } from "@/lib/db-features";
import { getViewer } from "@/lib/supabase/server";
import { hasSeal } from "@/lib/seal-run";
import { IntroAnswer } from "./intro-answer";
import { SealCheck } from "./seal-check";
import { splitProof } from "@/lib/proof-media";
import { loadVerify } from "@/lib/verify-load";
import { parseVouch } from "@/lib/proof-graph";
import { evidenceLinks, roleLabel, signerFacts, signerLine, stateLine, verifyDay, verifyUrl } from "@/lib/verify-public";

// A résumé verify link (supabase/verify-links.sql): one signed milestone as a recruiter checks it,
// signed in or not, as three questions (supabase/proof-page.sql): is it real, who saw it, and, when the
// member chose to show their answers to Torch, can they explain it. What was built, the evidence, who signed it, their role and when, and whether it
// still stands. Only public milestones; a revoked one says so. Not indexed by search engines.
// It's also the proof behind a LinkedIn profile (BRA-10): the credential and media links on LinkedIn
// carry ?src=li, so a visitor from LinkedIn is told what they're looking at, and a recruiter gets a
// next step. The preview image beside this file is what LinkedIn shows for the link.
export async function generateMetadata({ params }: PageProps<"/v/[id]">): Promise<Metadata> {
  const v = await loadVerify((await params).id);
  if (!v) return { title: "Verification not found", robots: { index: false, follow: false } };
  const who = `${v.member.first} ${v.member.last}`.trim();
  return { title: `Verify: ${v.title} · ${who}`, description: `${stateLine(v).text}. ${signerLine(v)}.`, robots: { index: false, follow: false } };
}

export default function VerifyPage({ params, searchParams }: PageProps<"/v/[id]">) {
  return (
    <main className="min-h-dvh text-text print:bg-white">
      <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" prefetch={false} aria-label="Brazework home"><Logo /></Link>
          <span className="text-sm text-muted">Verification record</span>
        </div>
        <Suspense fallback={<div className="mt-10 h-[28rem] shimmer rounded-3xl" aria-busy="true" />}>
          <Verify params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

/** One of the page's three questions, with its answer beside it. */
function Check({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="grid gap-x-8 gap-y-3 border-t border-line px-6 py-6 sm:grid-cols-[10.5rem_1fr] sm:px-8 sm:py-7">
      <h2 className="text-[1.05rem] font-medium tracking-[-0.015em]">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

const TONE = {
  ok: { cls: "bg-[color-mix(in_oklab,var(--ok)_13%,transparent)] text-ok", Icon: BadgeCheck },
  bad: { cls: "bg-[color-mix(in_oklab,var(--danger)_13%,transparent)] text-danger", Icon: ShieldX },
  warn: { cls: "bg-[color-mix(in_oklab,var(--pro)_13%,transparent)] text-pro", Icon: AlertTriangle },
};

async function Verify({ params, searchParams }: { params: PageProps<"/v/[id]">["params"]; searchParams: PageProps<"/v/[id]">["searchParams"] }) {
  const { id } = await params;
  const sp = await searchParams, fromLinkedin = sp.src === "li", token = typeof sp.for === "string" ? sp.for : "";
  const v = await loadVerify(id);
  if (!v) {
    return (
      <section className="mt-16 flex flex-1 flex-col items-start">
        <h1 className="text-3xl font-semibold tracking-tight">No public record at this link</h1>
        <p className="mt-3 max-w-md text-muted">The link may be mistyped, or its owner made this work private. Brazework only shows work that someone signed, and only while its owner keeps it public.</p>
        <Link href="/" prefetch={false} className="mt-8 inline-flex h-11 items-center rounded-lg bg-accent px-5 text-[0.9375rem] font-medium text-on-accent hover:opacity-90">What is Brazework?</Link>
      </section>
    );
  }
  const who = `${v.member.first} ${v.member.last}`.trim() || "A Brazework member";
  // Sent to a company by the member (supabase/career.sql): it says so, and they can ask to talk.
  let intro: { company: string; first: string; mine: boolean; answered: boolean } | null = null;
  if (/^[0-9a-f-]{36}$/i.test(token) && v.state === "valid" && (await dbFeatures()).career) intro = (await (await getViewer()).supabase.rpc("career_intro_for", { p_token: token, p_milestone: v.id })).data;
  const state = stateLine(v), seal = await hasSeal(v.id);
  const tone = TONE[state.tone];
  const { media, links } = splitProof(v.evidence, evidenceLinks(v));
  // Picture, one plain line, then a name. The first photo or video leads and the rest stay with the
  // evidence. Nothing added after signing leads (lib/proof-media.ts), so the signer could see it.
  const [lead, ...more] = media;
  const valid = v.state === "valid";
  const url = verifyUrl(env.siteUrl, v.id);
  const role = roleLabel(v.signer.role);
  const hand = (v.signer.kind === "vouch" && v.signer.vouched_by ? parseVouch(v.signer.vouched_by).name : v.signer.name || "").trim();

  const facts = signerFacts(v);
  // Their role is on the line under this one, so a vouch prints as it was signed, without the role again.
  const printed = v.signer.kind === "vouch" && v.signer.vouched_by ? v.signer.vouched_by : signerLine(v);

  const status = <p role="status" className={`flex items-center gap-2 px-6 py-3 text-sm font-semibold sm:px-8 ${tone.cls}`}><tone.Icon className="size-4 shrink-0" />{state.text}</p>;

  return (
    <>
      {fromLinkedin && (
        <p data-from="linkedin" className="mt-8 rounded-2xl border border-line bg-surface-2/60 px-4 py-3 text-sm leading-relaxed text-text-2 print:hidden">
          You opened this from {v.member.first || who}&apos;s LinkedIn. This is the record behind it: what was built, the evidence, and who saw it, checked live.
        </p>
      )}
      <article data-verify={v.state} className="mt-8 overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-float)] print:shadow-none">
        {/* A withdrawn signature is the first thing to know, so then the status goes above the picture. */}
        {!valid && status}
        {lead?.type === "video" && (
          <div data-lead-media><WorkVideo src={lead.url} poster={lead.poster} alt={`Video of the work: ${v.title}`} live frame /></div>
        )}
        {lead?.type === "image" && (
          <a data-lead-media href={lead.url} target="_blank" rel="noopener noreferrer" className="relative block aspect-[16/9] bg-surface-2">
            <Image src={lead.url} alt={`Photo of the work: ${v.title}`} fill sizes="(min-width: 768px) 720px, 100vw" loading="eager" fetchPriority="high" className="object-cover" />
          </a>
        )}
        <div className="p-6 sm:p-8">
          <h1 className="text-[clamp(1.75rem,5.4vw,2.75rem)] leading-[1.06] font-[420] tracking-[-0.035em] text-balance">{v.title}</h1>
          {valid && <p data-signed-by className="mt-3 text-[1.0625rem] leading-snug break-words text-text-2">{v.signer.kind === "vouch" ? "Signed" : "Verified"} by <span className="font-medium text-text">{printed}</span></p>}
          <p className="mt-4 text-sm text-muted">{who}{v.member.headline && ` · ${v.member.headline}`}</p>
          <p className="mt-0.5 text-sm text-muted">{v.project}{v.achieved_on && ` · ${verifyDay(v.achieved_on)}`}</p>
          {v.detail && <p className="mt-4 text-[0.9375rem] leading-relaxed text-text-2">{v.detail}</p>}
        </div>
        {valid && status}

        <Check title="Is it real?">
          {links.length === 0 && media.length === 0 && v.kept_private === 0 && <p className="text-sm text-muted">No evidence is shown publicly.</p>}
          {lead && more.length === 0 && links.length === 0 && <p className="text-sm text-text-2">The {lead.type === "video" ? "video" : "photo"} at the top is the evidence shown here.</p>}
          {links.length > 0 && (
            <ul className="space-y-2.5">
              {links.map((e) => (
                <li key={e.url} className="flex min-w-0 items-center gap-2 text-sm">
                  {e.type === "commit" ? <GitCommit className="size-4 shrink-0 text-muted" /> : <Link2 className="size-4 shrink-0 text-muted" />}
                  <a href={e.url} target="_blank" rel="noopener noreferrer nofollow" className="truncate underline-offset-4 hover:underline">{e.label}</a>
                  {e.after_signing && <span className="shrink-0 rounded bg-surface-2 px-1.5 py-0.5 text-xs text-muted">added after signing{e.added_at ? `, ${verifyDay(e.added_at)}` : ""}</span>}
                  <ExternalLink className="size-3 shrink-0 text-faint print:hidden" />
                </li>
              ))}
            </ul>
          )}
          {more.length > 0 && (
            <div className="mt-3 grid grid-cols-3 gap-2 first:mt-0">
              {more.slice(0, 6).map((m) => (
                <div key={m.url} className="relative aspect-[4/3] overflow-hidden rounded-xl bg-surface-2">
                  {m.type === "video"
                    ? <WorkVideo src={m.url} poster={m.poster} alt="Evidence video" live />
                    : <Image src={m.url} alt="Evidence photo" fill sizes="200px" className="object-cover" />}
                </div>
              ))}
            </div>
          )}
          {v.kept_private > 0 && <p className="mt-3 flex items-start gap-1.5 text-[max(12px,0.8125rem)] text-muted first:mt-0"><Lock className="mt-[3px] size-3 shrink-0" />{v.kept_private} more {v.kept_private === 1 ? "item" : "items"} (files, videos or club events) seen by the signer, not shown publicly.</p>}
        </Check>

        <Check title="Who saw it?">
          {/* The signer's hand over the printed line, as on the landing page's signed cards (BRA-79). Only
              while the signature stands: a revoked one keeps the printed line alone. */}
          {v.state === "valid" && hand && <span aria-hidden="true" className="sig block truncate border-b-[1.5px] border-text pb-1.5 text-[2.25rem] leading-none text-text">{hand}</span>}
          <p className={`font-medium break-words${v.state === "valid" && hand ? " mt-2.5" : ""}`}>{printed}</p>
          <p className="mt-0.5 text-sm text-muted">{[role && role[0].toUpperCase() + role.slice(1), verifyDay(v.signer.at)].filter(Boolean).join(", ") || "Date not recorded"}</p>
          {facts.length > 0 && (
            <ul data-signer-facts className="mt-3 space-y-1.5 text-sm">
              {facts.map((f) => <li key={f.text} className={f.weigh ? "text-wait" : "text-text-2"}>{f.text}</li>)}
            </ul>
          )}
          {v.pro.length > 0 && (
            <div className="mt-4 text-sm">
              <p className="text-muted">Also signed off by</p>
              <ul className="mt-1 space-y-1">{v.pro.map((p) => <li key={`${p.name}-${p.at}`}>{p.name}{p.title && `, ${p.title}`}{p.employer && ` at ${p.employer}`} · {verifyDay(p.at)}</li>)}</ul>
            </div>
          )}
        </Check>

        {seal && <Check title="Has it changed?"><SealCheck id={v.id} sealedAt={seal.sealedAt} signedAt={seal.signedAt} /></Check>}

        {/* Only the answers the member chose. With none, this says nothing at all: a missing answer isn't a mark
            against anyone, and what stayed unclear is never public (supabase/proof-page.sql). */}
        {v.explained && v.explained.answers.length > 0 && (
          <Check title={`Can ${v.member.first || "they"} explain it?`}>
            <ol data-explained className="space-y-6">
              {v.explained.answers.map((a) => (
                <li key={a.q}>
                  <p className="flex gap-2 text-sm leading-relaxed text-muted"><TorchMark size={20} className="mt-px shrink-0" /><span><span className="sr-only">Torch asked: </span>{a.q}</span></p>
                  <blockquote className="mt-2 text-[1.15rem] leading-snug tracking-[-0.012em] break-words whitespace-pre-line text-text">{a.a}</blockquote>
                </li>
              ))}
            </ol>
            <p className="mt-5 text-[max(12px,0.8125rem)] leading-relaxed text-muted">{v.member.first || "They"} told Torch, Brazework&apos;s AI interviewer, on {verifyDay(v.explained.at)}, and chose what to show here. Torch never scores anyone, and the answers aren&apos;t part of the signature.</p>
          </Check>
        )}
        <footer className="flex flex-wrap items-center gap-4 border-t border-line bg-surface-2/50 px-6 py-4 sm:px-8">
          <div className="rounded-lg bg-white p-1"><QrCode value={url} size={88} label="QR code for this verification page" /></div>
          <div className="min-w-0 flex-1 text-xs leading-relaxed text-muted">
            <p className="truncate font-medium text-text-2">{url.replace(/^https?:\/\//, "")}</p>
            <p>Checked live on {verifyDay(v.checked_at)}. If the signature is withdrawn, this page says so.</p>
          </div>
        </footer>
      </article>
      {intro && <IntroAnswer token={token} {...intro} />}
      <p className="mt-4 text-sm leading-relaxed text-muted print:hidden">
        Brazework is where people in STEM build real work, get it verified, and get the opportunities it earns. A club officer verifies work from their club; a professor, coworker, mentor or anyone else who saw it signs by email, and this page says what kind of address it was. The member can&apos;t sign their own work or edit it after it&apos;s signed.
      </p>
      <section aria-label="What next" className="mt-auto grid gap-3 pt-12 sm:grid-cols-2 print:hidden">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <p className="text-[0.9375rem] font-semibold">Hiring?</p>
          <p className="mt-1 text-sm leading-relaxed text-muted">Find more people by signed work in their field, and message them.</p>
          <Link href="/book?kind=talent" prefetch={false} className="mt-4 inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-on-accent hover:opacity-90">Find builders</Link>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-5">
          <p className="text-[0.9375rem] font-semibold">Build things too?</p>
          <p className="mt-1 text-sm leading-relaxed text-muted">Build real work, get it verified, and get the opportunities it earns. Free to start.</p>
          <Link href="/signup" prefetch={false} className="mt-4 inline-flex h-10 items-center rounded-lg border border-line px-4 text-sm font-medium hover:bg-hover">Start your own record</Link>
        </div>
      </section>
    </>
  );
}
