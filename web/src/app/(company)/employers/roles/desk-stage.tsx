import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { Pic } from "@/lib/pictures";
import { LocalTime } from "@/components/torch/local-time";
import type { DeskMove } from "@/lib/torch/lead";
import { DeskInvite } from "./roles-client";
import "@/components/torch/brief.css";
import "./desk.css";

// The top of a company's desk (2026-12-30): the next thing to do, and the page it's about lying beside it, with the two
// questions already readable. With nobody to read about yet, the page is the invitation. Decided on the server
// (lib/torch/lead.ts deskMove). It names a candidate and what's ready, and never how they did.
export function DeskStage({ pic, move: m, asks, company, orgId, roles }: { /** The work the next brief is about. */ pic?: Pic; move: DeskMove; /** The next brief's questions. */ asks: string[]; company: string; orgId: string; roles: { id: string; title: string }[] }) {
  const one = "who" in m ? m : null;
  const say = m.step === "mark" ? { h: "How did the call go?", p: <>You met <b>{one!.who}</b> for {one!.role}. Mark what each question told you while it&apos;s fresh.</>, go: "Mark the answers" }
    : m.step === "read" ? { h: "Know what to ask.", p: <><b>{one!.who}</b> explained their work{one!.about ? <>, &ldquo;{one!.about}&rdquo;</> : ""}. {one!.brief ? "I've written one page for your engineer, with the two questions to ask on the call." : "Their report is ready for your engineer."}</>, go: one!.brief ? "Read the brief" : "Read the report" }
    : m.step === "wait" ? { h: m.n === 1 ? "One candidate has your link." : `${m.n} candidates have your link.`, p: <>I&apos;ll write the brief as soon as someone sends their answers. Who else are you meeting?</>, go: "" }
    : { h: "Who are you meeting next?", p: <>I&apos;ll ask them three questions about something they built. Your engineer gets one page with what to ask on the call.</>, go: "" };
  return (
    <section className="dk-top" aria-label="Your next step with Torch" data-step={m.step} data-pic={pic ? "" : undefined}>
      {pic && <span className="dk-shot"><Image src={pic.src} alt={pic.alt} fill unoptimized sizes="24rem" /></span>}
      <div className="dk-say">
        <h2>{say.h}</h2>
        <p>{say.p}</p>
        {one && m.step === "read" && m.at && <p className="dk-call">Your call is <LocalTime at={m.at} /></p>}
        {one && <Link href={`/employers/interviews/${one.id}`} className="dk-go">{say.go} <ArrowRight aria-hidden="true" /></Link>}
      </div>
      {one ? (
        <Link href={`/employers/interviews/${one.id}`} tabIndex={-1} className="dk-page">
          <span className="dk-for">{one.about || one.who}<i>{one.role}</i></span>
          {asks.length ? <ol>{asks.slice(0, 2).map((a, n) => <li key={a}><b aria-hidden="true">{n + 1}</b><span>{a}</span></li>)}</ol> : <span className="dk-plain">What they explained, in their words, and the work it came from.</span>}
          <span className="dk-foot">Private to {company}. No score and no ranking.</span>
        </Link>
      ) : <div className="dk-page dk-form"><DeskInvite orgId={orgId} roles={roles} /></div>}
    </section>
  );
}
