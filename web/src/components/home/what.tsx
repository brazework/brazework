"use client";
import { ArrowRight, FileText, Link2, Mail, Paperclip } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { TALKS } from "@/components/front/talks";
import { cleanBuild, signupHref } from "@/lib/front-door";
import { Seal } from "./braid";

// What Brazework is, right under the hero (2026-12-28): one sentence, then the product in three cards that
// answer to the visitor. Someone who builds types their work and a name, and watches it get signed and turn into
// a link; a company picks who it's interviewing, and Torch's question and the one to ask next change with it.
// Every card starts on a finished example, so it reads without touching it. What's typed stays on this page, except
// the work itself, which goes along to sign-up when they press the button (lib/front-door.ts).
const WORK = "Made our robot arm 2.3 seconds faster per part", SIGNER = "Dana Ruiz";
const SIDES = [
  { id: "people", tab: "I build things", play: "Try it. Type something you built, then a name to sign it.", more: "Free for students and clubs. Professionals start free.",
    steps: [["Save what you built", "A project, a repair, a result at work. Add a photo, a file or a link as proof."],
      ["Someone who saw it signs", "A professor, coworker or manager gets an email, reads it and types their name. No account needed."],
      ["Share one link", "Put it on LinkedIn, your résumé or an application. Anyone can open it and see who signed."]] },
  { id: "companies", tab: "I’m hiring", play: "Try it. Pick who you’re interviewing.", more: "Start with a 90-day pilot around one open role.",
    steps: [["Send candidates one link", "It goes out with your interview invite. They need no account, and it’s free for them."],
      ["Torch asks about their work", "Torch is our AI. It asks three questions about one thing they built. It never scores anyone."],
      ["Walk in knowing what to ask", "Your engineer gets one page: what was explained, what wasn’t, and two questions to ask."]] },
] as const;

export function What() {
  const [at, setAt] = useState(0);
  const [work, setWork] = useState("");
  const [name, setName] = useState("");
  const [field, setField] = useState(0);
  const side = SIDES[at], talk = TALKS[field];
  const built = work.trim() || WORK, signer = name.trim() || SIGNER;
  const mine = cleanBuild(work);

  const views = at === 0 ? [
    <>
      <label htmlFor="what-work" className="bw-what-l">What did you build?</label>
      <textarea id="what-work" rows={2} maxLength={100} value={work} onChange={(e) => setWork(e.target.value.replace(/\n/g, " "))} placeholder={WORK} className="bw-what-in bw-what-t" />
      {!mine && <p className="mt-4 flex flex-wrap gap-2"><span className="bw-file"><Paperclip className="size-3.5" aria-hidden="true" />cycle-test.csv</span><span className="bw-file"><Paperclip className="size-3.5" aria-hidden="true" />cobot-arm.step</span></p>}
      {mine && <p className="mt-4 text-[13.5px] text-[var(--bw-muted)]">Next you&rsquo;d add a photo, file or link.</p>}
    </>,
    <>
      <p className="flex items-center gap-2 text-[13.5px] text-[var(--bw-muted)]"><Mail className="size-4 shrink-0" aria-hidden="true" />Did you see this work?</p>
      <p className="mt-2 line-clamp-2 text-[15px] leading-snug">{built}</p>
      <p className="bw-what-sign" aria-hidden="true"><span className="bw-script">{signer}</span></p>
      <label htmlFor="what-name" className="sr-only">Type a name to sign it</label>
      <input id="what-name" value={name} maxLength={24} autoComplete="off" onChange={(e) => setName(e.target.value)} placeholder="Type a name to sign" className="bw-what-in mt-3 text-[15px]" />
    </>,
    <>
      <p className="flex items-center gap-2 text-[15px] font-medium text-[var(--accent-bw)]"><Seal size={20} /><span key={signer === SIGNER ? "eg" : "own"} className="bw-what-new min-w-0 truncate">Signed by {signer}</span></p>
      <p className="bw-what-t mt-2 line-clamp-2">{built}</p>
      <p className="bw-what-link"><Link2 className="size-4 shrink-0" aria-hidden="true" />brazework.com/v/8f2k4q</p>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13.5px] text-[var(--bw-muted)]"><span>LinkedIn</span><span>Résumé</span><span>Applications</span></p>
    </>,
  ] : [
    <>
      <p className="bw-what-l">Who are you interviewing?</p>
      <div role="group" aria-label="Who are you interviewing?" className="mt-3 flex flex-wrap gap-2">
        {TALKS.map((t, i) => <button key={t.id} type="button" className="bw-chip" aria-pressed={i === field} onClick={() => setField(i)}>{t.field}</button>)}
      </div>
      <p key={talk.id} className="bw-what-link bw-what-new"><Link2 className="size-4 shrink-0" aria-hidden="true" />{`Link for ${talk.who.split(",")[0]}`}</p>
    </>,
    <div key={talk.id} className="bw-what-new">
      <p className="flex items-start gap-2.5 text-[15px] leading-snug"><span className="bw-torch-mark size-7! shrink-0 text-[12px]" aria-hidden="true">T</span><span className="pt-1"><span className="sr-only">Torch asks: </span>{talk.q}</span></p>
      <p className="bw-said mt-3 ml-auto text-[14.5px]!">{talk.a}</p>
    </div>,
    <div key={talk.id} className="bw-what-new">
      <p className="flex items-center gap-2 text-[13.5px] text-[var(--accent-bw)]"><FileText className="size-4" aria-hidden="true" />Ask this next</p>
      <p className="bw-what-t mt-2">{talk.ask}</p>
      <p className="mt-3 text-[14px] leading-snug text-[var(--bw-muted)]"><span className="font-medium text-[var(--bw-text)]">Good answer</span> {talk.good}</p>
      <p className="mt-1.5 text-[14px] leading-snug text-[var(--bw-muted)]"><span className="font-medium text-[var(--bw-text)]">Worry if</span> {talk.worry}</p>
    </div>,
  ];

  return (
    <section id="what" aria-labelledby="what-h" className="bw-paper relative pt-24 pb-10 md:pt-28 md:pb-14">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
        <div className="mx-auto max-w-[46rem] text-center">
          <h2 id="what-h" className="bw-h2">What is Brazework?</h2>
          <p className="mx-auto mt-4 max-w-[38rem] text-[clamp(1.05rem,1.5vw,1.2rem)] leading-relaxed text-pretty text-[var(--bw-muted)]">A record of work you&rsquo;ve really done, signed by someone who saw it. Companies can use it to interview people about that work.</p>
          <div role="group" aria-label="Show how it works for" className="bw-what-switch mt-8">
            {SIDES.map((s, i) => <button key={s.id} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>{s.tab}</button>)}
          </div>
          <p className="mt-4 text-[15px] text-balance text-[var(--bw-muted)]">{side.play}</p>
        </div>
        <ol key={side.id} className="bw-what mt-7 md:mt-9">
          {side.steps.map(([title, body], i) => (
            <li key={title} style={{ "--i": i } as React.CSSProperties}>
              <div className="bw-what-view">{views[i]}</div>
              <h3><span aria-hidden="true">{i + 1}</span>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-9 flex flex-col items-center gap-3 text-center">
          <Link href={at === 0 ? signupHref("", mine) : "/companies"} className="bw-btn">{at === 0 ? "Start your record" : "See it for companies"} <ArrowRight className="size-4" aria-hidden="true" /></Link>
          <p className="text-[14px] text-[var(--bw-muted)]">{side.more} Example work and people.</p>
        </div>
      </div>
    </section>
  );
}
