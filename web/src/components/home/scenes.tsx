"use client";
import { Check, Minus } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/forge";
import { Seal } from "./braid";
import { SceneCount, useScrollScene } from "./scene-stack";

// For schools (redesign 2026-12), scroll-locked on ink: the four offices a school buys Brazework
// for, one at a time, each with what it would see, across the whole campus. The school pays;
// students and clubs never do (docs/strategy.md). Numbers are examples.
const OUTCOMES = [
  { office: "Admissions", title: "A public showcase", body: "Show signed student projects to prospective students, families and donors.", soon: false },
  { office: "Career center", title: "Placement data", body: "See which employers are exploring student work. Placement reporting is in development.", soon: true },
  { office: "Partners", title: "Sponsors and placement sites", body: "Capstone sponsors and internship hosts can review and sign results straight from their email.", soon: false },
  { office: "Student life", title: "Club engagement", body: "See which clubs are active, who's participating and how much work gets signed each semester.", soon: false },
];

const DEPTS = [
  { name: "Mechanical", n: 412 }, { name: "Computer science", n: 388 }, { name: "Electrical", n: 251 },
  { name: "Civil", n: 174 }, { name: "Aerospace", n: 133 }, { name: "Materials", n: 96 },
];

export function SchoolsScene() {
  const { ref, step, go } = useScrollScene(OUTCOMES.length);
  return (
    <section id="schools" data-tone="ink" ref={ref} aria-labelledby="schools-h" className="pin bw-ink" data-step={step}>
      <div className="pin-stage relative isolate flex items-center overflow-hidden">
        <div aria-hidden="true" className="bw-campus" />
        <div className="relative mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-8 px-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <p className="text-[15px] text-white/60">For schools</p>
            <h2 id="schools-h" className="bw-h2 mt-3 text-white">Help students leave with proof of their work.</h2>
            <ul className="mt-7 hidden flex-col gap-1 lg:flex">
              {OUTCOMES.map((o, k) => (
                <li key={o.title}>
                  <button type="button" aria-pressed={k === step} onClick={() => go(k)} data-state={k === step ? "now" : "other"} className="bw-office w-full rounded-2xl px-4 py-3 text-left">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-[17px] font-medium tracking-[-0.01em]">{o.title}</span>
                      <span className="shrink-0 text-[13px] text-white/50">{o.office}{o.soon && ", with pilot schools"}</span>
                    </span>
                    <span className="bw-office-body"><span className="overflow-hidden"><span className="block pt-1.5 text-[15px] leading-relaxed text-white/70">{o.body}</span></span></span>
                  </button>
                </li>
              ))}
            </ul>
            <ol aria-label="What each school office gets" className="bw-school-journey mt-7 lg:hidden">
              {OUTCOMES.map((o, k) => (
                <li key={o.title} className="bw-school-stop">
                  <div className="bw-school-stop-card" data-current={k === step || undefined}>
                    <p className="text-[13px] text-white/65">{o.office}{o.soon && ", with pilot schools"}</p>
                    <h3 className="mt-1 text-lg font-medium text-white"><button type="button" aria-pressed={k === step} onClick={() => go(k)}>{o.title}</button></h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-white/75">{o.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/schools" className="bw-btn bw-btn-light">See what schools get</Link>
              <a href="#pilot" className="bw-btn bw-btn-ghost-ink">Start a pilot</a>
            </div>
            <p className="mt-4 text-[14px] text-white/55">Priced per school, never per student or club. <Link href="/pricing" className="text-white underline-offset-4 hover:underline">See pricing</Link></p>
          </div>

          <figure aria-hidden="true" className="bw-school-view relative grid">
            <div className="bw-pane" data-show={step === 0 || undefined}>
              <p className="text-[13px] text-white/55">Signed this semester, by department</p>
              <ul className="mt-5 flex flex-col gap-3.5">
                {DEPTS.map((d, i) => (
                  <li key={d.name} className="grid grid-cols-[minmax(0,1fr)_minmax(2rem,1fr)_2.5rem] items-center gap-3 text-[14px] lg:grid-cols-[10.5rem_1fr_3rem]">
                    <span className="truncate text-white/80">{d.name}</span>
                    <span className="bw-meter"><span className="bw-meter-fill" style={{ "--w": d.n / 412, "--i": i } as React.CSSProperties} /></span>
                    <span className="text-right tabular-nums text-white/70">{d.n}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="bw-pane" data-show={step === 1 || undefined}>
              <p className="text-[13px] text-white/55">Who looked at your students&apos; work this month</p>
              <ul className="mt-5 flex flex-col divide-y divide-white/10">
                {[["Northwind Aero", "12 robotics records", "2 hired"], ["Halden Motorsport", "8 chassis records", "1 interview"], ["Riverside Energy", "9 controls records", "3 hired"], ["Brightline Robotics", "6 embedded records", "1 interview"]].map(([who, what, did]) => (
                  <li key={who} className="flex items-center justify-between gap-4 py-3 text-[14px]"><span><span className="block text-white">{who}</span><span className="text-white/55">{what}</span></span><span className="rounded-full bg-white/10 px-2.5 py-1 text-[12px] text-white/80">{did}</span></li>
                ))}
              </ul>
            </div>
            <div className="bw-pane" data-show={step === 2 || undefined}>
              <p className="text-[13px] text-white/55">Signed off by partners, by email</p>
              <ul className="mt-5 flex flex-col gap-3">
                {[["Capstone sponsor", "Halden Motorsport signed off the FSAE frame tests"], ["Internship host", "Northwind Aero signed 14 summer internships"], ["Club advisor", "Rocketry Club officers signed 22 builds"]].map(([k, v]) => (
                  <li key={k} className="flex items-start gap-3 rounded-2xl bg-white/[0.06] px-4 py-3 text-[14px]"><Seal size={20} className="mt-0.5 shrink-0 text-white" /><span><span className="block text-white/55">{k}</span>{v}</span></li>
                ))}
              </ul>
            </div>
            <div className="bw-pane" data-show={step === 3 || undefined}>
              <p className="text-[13px] text-white/55">Clubs this semester</p>
              <div className="mt-5 grid grid-cols-3 gap-3">
                {[["38", "active clubs"], ["1,240", "members doing the work"], ["96", "pieces signed this month"]].map(([n, l]) => (
                  <div key={l} className="rounded-2xl bg-white/[0.06] p-4"><p className="text-[2rem] leading-none font-medium tracking-[-0.03em] tabular-nums">{n}</p><p className="mt-2 text-[13px] leading-snug text-white/60">{l}</p></div>
                ))}
              </div>
              <p className="mt-5 text-[14px] leading-relaxed text-white/70">Pre-med society, robotics, debate, the student newspaper, the design collective. One report for all of them.</p>
            </div>
            <figcaption className="bw-school-cap text-right text-[12px] text-white/40">Example numbers and organizations</figcaption>
          </figure>
        </div>
      </div>
      <SceneCount step={step} total={OUTCOMES.length} go={go} />
    </section>
  );
}

// Why it counts (redesign 2026-12): the same piece of work as a résumé line, as a
// LinkedIn entry, and as LinkedIn with Brazework, one column at a time (it plays, or a chip picks one).
const ROWS = ["Who confirms it", "What it shows", "After you leave"];
const COLS = [
  { id: "resume", name: "A résumé", cells: ["Nobody, until the interview", "One line, in your words", "Out of date by spring"] },
  { id: "linkedin", name: "LinkedIn on its own", cells: ["Whoever endorses it", "A line under Projects", "Up to date, but self-reported"] },
  { id: "brazework", name: "LinkedIn with Brazework", cells: ["The professor, sponsor or manager who saw it", "The work, the proof and each teammate's part", "Signed work on your profile for good"] },
];

export function CompareScene() {
  const { ref, step, go } = useScrollScene(COLS.length);
  return (
    <section id="compare" ref={ref} data-step={step} aria-labelledby="compare-h" className="pin bw-paper">
      <div className="pin-stage flex items-center">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
          <h2 id="compare-h" className="bw-h2 max-w-[20ch]">Bring proof to your LinkedIn and résumé.</h2>
          <p className="mt-4 max-w-[38rem] text-[17px] leading-relaxed text-[var(--bw-muted)]">Give someone reviewing your application a way to see the result, check the evidence and see who signed it.</p>
          <div className="bw-compare-steps mt-6 flex flex-wrap gap-2" role="group" aria-label="Compare types of proof">
            {COLS.map((c, k) => (
              <button key={c.id} type="button" className="bw-chip" aria-pressed={k === step} onClick={() => go(k)}>{c.name}</button>
            ))}
          </div>
          <div className="bw-compare-cards mt-5 grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
            {COLS.map((c, k) => {
              const us = c.id === "brazework";
              return (
                <div key={c.id} data-on={k === step || undefined} className={cn("bw-col", us && "bw-col-us")}>
                  <h3 className="flex items-center gap-2 text-[17px] font-medium tracking-[-0.01em]">{us && <Seal size={20} />}{c.name}</h3>
                  <dl className="mt-4 flex flex-col gap-3">
                    {c.cells.map((x, i) => (
                      <div key={ROWS[i]} className={cn(!us && i === 1 && "max-md:hidden")}>
                        <dt className="text-[12.5px] text-[var(--bw-faint)]">{ROWS[i]}</dt>
                        <dd className={cn("mt-0.5 flex items-start gap-2 text-[15px] leading-snug", us ? "font-medium" : "text-[var(--bw-muted)]")}>
                          {us ? <Check className="mt-0.5 size-4 shrink-0 text-[var(--accent-bw)]" aria-hidden="true" /> : <Minus className="mt-0.5 size-4 shrink-0 text-[var(--bw-faint)]" aria-hidden="true" />}{x}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              );
            })}
          </div>
          <p className="mt-6 max-w-[46rem] text-[14px] leading-relaxed text-[var(--bw-muted)]">Add a signed result to Licenses &amp; certifications on LinkedIn. Use the same verification link on your résumé, Handshake or a job application.</p>
        </div>
      </div>
      <SceneCount step={step} total={COLS.length} go={go} />
    </section>
  );
}
