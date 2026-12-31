"use client";
import { Check, Link2, Paperclip } from "lucide-react";
import { SceneCount, useScrollScene } from "@/components/home/scene-stack";
import { MARKS } from "@/lib/torch/brief";
import { JORDAN } from "./cases";

// How an interview goes, for a company: the homepage's own steps (home/how-scene.tsx), with whose turn it is and
// how long it takes them. It follows the same made-up engineer as the rest of the page (cases.ts).
const [first, second] = JORDAN.talk, ask = JORDAN.brief.questions[0];
const STEPS = [
  { who: "You", takes: "One minute", title: "Send one link", body: "Add it to your interview invite. Your candidate needs no account, and it's free for them.", view: (
    <>
      <p className="text-[13px] text-[var(--bw-muted)]">New interview</p>
      <p className="cd-t">{JORDAN.role}</p>
      <p className="bw-what-link"><Link2 className="size-4 shrink-0" aria-hidden="true" />Interview link for Jordan</p>
      <span className="bw-btn bw-btn-sm mt-6 inline-flex">Copy link</span>
    </>
  ) },
  { who: "Your candidate", takes: "About 10 minutes", title: "They show Torch something they built", body: "Torch, our career engine, asks three questions about their own decisions. You see nothing they share or write until they press Send.", view: (
    <>
      <p className="bw-said ml-auto">{JORDAN.said}</p>
      <p className="mt-3 flex justify-end"><span className="bw-file"><Paperclip className="size-3.5" aria-hidden="true" />{JORDAN.files[1]}</span></p>
      <Torch>{first[0]}</Torch>
      <p className="bw-said mt-4 ml-auto">{first[1]}</p>
      <Torch>{second[0]}</Torch>
    </>
  ) },
  { who: "Your engineer", takes: "2 minutes to read", title: "Your engineer gets one page", body: "What was explained, what wasn't, and two questions to ask on the call.", view: (
    <>
      <p className="text-[13px] font-medium text-[var(--accent-bw)]">Ask this first</p>
      <p className="cd-t">{ask.ask}</p>
      <p className="cd-well"><b><Check className="size-4 text-ok" aria-hidden="true" />Good answer</b>{ask.good}</p>
      <p className="cd-well"><b>Then change one thing</b>{ask.deeper}</p>
    </>
  ) },
  { who: "Your team", takes: "One tap each", title: "Your team decides", body: "After the call, mark how each question went. Torch never scores, ranks or rejects anyone.", view: (
    <>
      <p className="text-[13px] text-[var(--bw-muted)]">After the call: how did they answer?</p>
      <p className="cd-t">{ask.ask}</p>
      <p className="mt-5 flex flex-wrap gap-2">{MARKS.map((m) => <span key={m.id} className="cd-mark" data-on={m.id === "held_up" || undefined}>{m.label}</span>)}</p>
      <p className="mt-5 text-[14px] text-[var(--bw-muted)]">Only your team sees this.</p>
    </>
  ) },
];

function Torch({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 flex items-start gap-2.5 text-[15px] leading-snug"><span className="bw-torch-mark text-[13px]" aria-hidden="true">T</span><span className="pt-1.5"><span className="sr-only">Torch asks: </span>{children}</span></p>;
}

export function CompanyHow() {
  const { ref, step, go } = useScrollScene(STEPS.length);
  return (
    <section id="how" ref={ref} aria-labelledby="how-h" className="bw-paper bw-paper-2 relative py-20 md:py-28" style={{ "--p": (step + 1) / STEPS.length } as React.CSSProperties} data-step={step}>
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
        <div>
          <h2 id="how-h" className="bw-h2">One link does it.</h2>
          <ol className="bw-steps mt-7 lg:mt-9">
            {STEPS.map((s, k) => (
              <li key={s.title} data-state={k < step ? "done" : k === step ? "now" : "ahead"} className="bw-step">
                <h3>
                  <button type="button" aria-pressed={k === step} onClick={() => go(k)} className="flex w-full items-center gap-4 text-left">
                    <span aria-hidden="true" className="bw-step-num">{k + 1}</span>
                    <span className="text-[clamp(1.1rem,1.8vw,1.35rem)] font-medium tracking-[-0.02em]">{s.title}</span>
                  </button>
                </h3>
                <div className="bw-step-body"><div className="overflow-hidden"><p className="pt-1.5 pl-12 text-[15px] leading-relaxed text-[var(--bw-muted)]">{s.body}</p><p className="pt-1.5 pl-12 text-[14px]"><span className="text-[var(--accent-bw)]">{s.who}</span><span className="text-[var(--bw-muted)]">, {s.takes.toLowerCase()}</span></p></div></div>
              </li>
            ))}
          </ol>
        </div>
        <figure className="bw-demo relative mx-auto w-full max-w-[33rem]">
          {STEPS.map((s, k) => <div key={s.title} className="bw-demo-card content-center" data-show={k === step || undefined} inert={k !== step} aria-hidden={k !== step}>{s.view}</div>)}
          <figcaption className="absolute right-0 -bottom-7 text-[12.5px] text-[var(--bw-muted)]">Example work and people</figcaption>
        </figure>
      </div>
      <div className="mt-14"><SceneCount step={step} total={STEPS.length} go={go} names={STEPS.map((s) => s.title)} /></div>
    </section>
  );
}
