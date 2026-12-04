"use client";
import { BadgeCheck, Building2, Check, Download, FileText, FolderKanban, Globe, Users } from "lucide-react";
import { useState } from "react";
import { useScrollRun } from "./use-scroll-run";
import { Seal } from "@/components/app/verified-seal";
import { cn } from "@/lib/forge";
import { Face } from "./screens";

// /schools: try the portal (2026-11-27; not a learning platform since 2026-11-29, BRA-8). A working
// model of a school's Brazework, in five rooms the way faculty and offices use it: the class's
// projects, the public showcase, capstone sponsors, the dean's evidence and student life's clubs.
// Verify a team's milestone (ticking the ABET outcomes it shows) and the showcase, the sponsor's
// sign-off, the evidence and the club's numbers change with it. Ticking outcomes at verification is
// being built with pilot schools (the Evidence room says so). A guide at the top walks the three
// moves. Example school, people, companies and numbers; nothing here is saved.
//
// A journey since 2026-12-01 (PortalTour): the section locks and scrolling plays a tour through it.
// Team Atlas's milestone opens, Prof. Ruiz verifies it, and it turns up in the showcase, with the
// sponsor, in the dean's evidence and in student life's view. Click anything and the portal is yours
// from there; scroll on to the next stop and the tour picks up again. Where nothing locks (a short
// screen, reduced motion) it's the portal to try, as before.

type Sub = { id: string; team: string; members: string; title: string; file: string; club?: string; sponsor?: string; verified: boolean; outcomes: number[] };
const OUTCOMES = ["Solving complex problems", "Engineering design", "Communication", "Ethics", "Teamwork", "Experimentation", "Learning"];
const START: Sub[] = [
  { id: "a", team: "Team Atlas", members: "Maya Chen, Noah Feld, Tara Singh", title: "Cut the pick-and-place cycle from 9.4 to 7.1 seconds", file: "cycle-test-500-runs.csv", sponsor: "Northbridge Automation", verified: false, outcomes: [1, 5, 4] },
  { id: "b", team: "Team Vega", members: "Leo Park, Ana Ruiz", title: "Gripper holds 3 kg at ±0.05 mm over 200 picks", file: "grip-repeatability.xlsx", club: "Robotics Club", verified: false, outcomes: [1, 5] },
  { id: "c", team: "Team Orion", members: "Sam Ortiz, Priya Nair", title: "Path planner avoids 12 of 12 obstacles at 0.5 m/s", file: "planner-run-04.mp4", sponsor: "Halden Aerospace", verified: true, outcomes: [0, 5] },
];
const BASE = [41, 28, 12, 9, 33, 46, 15];
const CLUBS = [{ name: "Robotics Club", members: 58, builds: 11 }, { name: "Rocketry Club", members: 34, builds: 9 }, { name: "Aerial Robotics", members: 21, builds: 6 }];
const SPONSORS = [{ name: "Northbridge Automation", team: "a", met: 3 }, { name: "Halden Aerospace", team: "c", met: 2 }, { name: "Corvel Medical", team: null, met: 0 }];
const SHOWN = ["Wind tunnel drag study, NACA 2412", "Water filter for a clinic, field test", "Bike frame fatigue test to 50k cycles"];
const ROOMS = [
  { id: "projects", label: "Projects", who: "Faculty", icon: FolderKanban },
  { id: "showcase", label: "Showcase", who: "Admissions", icon: Globe },
  { id: "sponsors", label: "Sponsors", who: "Corporate relations", icon: Building2 },
  { id: "evidence", label: "Evidence", who: "Dean", icon: BadgeCheck },
  { id: "clubs", label: "Clubs", who: "Student life", icon: Users },
] as const;
type Room = (typeof ROOMS)[number]["id"];
type View = { room: Room; subs: Sub[]; open: string | null; fresh: number[]; exported: boolean };

// The tour, one stop per stretch of scrolling: what the portal shows there, and what it says.
const FIRST: View = { room: "projects", subs: START, open: null, fresh: [], exported: false };
const ATLAS = START.map((s) => (s.id === "a" ? { ...s, verified: true } : s));
const TOUR: { say: string; view: View }[] = [
  { say: "Your class's teams log what they built", view: FIRST },
  { say: "Open Team Atlas's milestone and check the evidence", view: { ...FIRST, open: "a" } },
  { say: "Verified: it's on each teammate's record", view: { ...FIRST, subs: ATLAS, open: "a", fresh: START[0].outcomes } },
  { say: "Admissions shows it on the public showcase", view: { ...FIRST, room: "showcase", subs: ATLAS, fresh: START[0].outcomes } },
  { say: "Its sponsor gets results to sign off", view: { ...FIRST, room: "sponsors", subs: ATLAS, fresh: START[0].outcomes } },
  { say: "It counts in the dean's evidence", view: { ...FIRST, room: "evidence", subs: ATLAS, fresh: START[0].outcomes } },
  { say: "Student life sees what every club builds", view: { ...FIRST, room: "clubs", subs: ATLAS, fresh: START[0].outcomes } },
];

// /schools' portal section: it locks on a phone or a laptop and the scroll plays the tour. Laid out
// like the landing page's 3D viewer (2026-12-03): on a laptop the tour's stops are a list beside the
// portal, each a button; on a phone the portal fills the screen and says where it is itself.
export function PortalTour() {
  const { run, pinned, at, go } = useScrollRun(TOUR.length, { phone: true });
  return (
    <section id="portal" ref={run} aria-labelledby="portal-h" data-pinned={pinned || undefined} style={{ "--tour-len": `${TOUR.length * 46 + 100}svh` } as React.CSSProperties} className="tour-run bw-paper bw-paper-2 scroll-mt-20 py-16 md:py-24">
      <div className="tour-pin">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-6 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1.38fr)] lg:gap-12">
          <div className="min-w-0">
            <h2 id="portal-h" className="bw-h2">Try the portal</h2>
            <p className="tour-lead mt-4 max-w-[26rem] text-[16.5px] leading-relaxed text-[var(--bw-muted)]">A class&apos;s projects the way your faculty verify them, and the views your offices get. Verify a team&apos;s milestone, then see where it counts.</p>
            <ol aria-label="The tour" className="bw-view-steps mt-8 flex flex-col max-lg:hidden">
              {TOUR.map((t, k) => (
                <li key={t.say} data-state={k === at ? "now" : k < at ? "done" : "ahead"}>
                  <button type="button" onClick={() => go(k)} className="flex w-full items-center gap-3 py-0.5 text-left text-[15px] leading-snug">
                    <span aria-hidden="true" className="bw-step-n">{k + 1}</span>{t.say}
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div className="min-w-0"><Portal tour={at} pinned={pinned} /></div>
        </div>
      </div>
    </section>
  );
}

export function Portal({ tour = null, pinned = false }: { tour?: number | null; pinned?: boolean }) {
  // While the tour plays, the portal shows its stop; once you act, it's yours until the tour moves on.
  const [own, setOwn] = useState<View>(FIRST);
  const [mineAt, setMineAt] = useState<number | null>(null);
  const touring = tour !== null && mineAt !== tour;
  const view = touring ? TOUR[tour].view : own;
  const act = (f: (v: View) => View) => { setOwn(f(view)); setMineAt(tour); };
  const { room, subs, open, fresh, exported } = view;
  const setOpen = (id: string | null) => act((v) => ({ ...v, open: id }));
  const setExported = (x: boolean) => act((v) => ({ ...v, exported: x }));
  const sub = subs.find((s) => s.id === open);
  const mine = subs.filter((s) => s.verified && s.id !== "c");
  const done = mine.length;
  const guide = [!!open || done > 0, done > 0, done > 0 && room !== "projects"];

  const evidence = BASE.map((n, i) => n + mine.filter((s) => s.outcomes.includes(i)).length);
  const clubs = CLUBS.map((c) => ({ ...c, builds: c.builds + mine.filter((s) => s.club === c.name).length }));
  const verifiedTeam = (id: string | null) => !!id && subs.some((s) => s.id === id && s.verified);

  const tick = (i: number) => act((v) => ({ ...v, subs: v.subs.map((s) => s.id === v.open ? { ...s, outcomes: s.outcomes.includes(i) ? s.outcomes.filter((x) => x !== i) : [...s.outcomes, i].sort() } : s) }));
  const verify = () => act((v) => ({ ...v, subs: v.subs.map((s) => (s.id === v.open ? { ...s, verified: true } : s)), fresh: sub ? sub.outcomes : [] }));
  const go = (r: Room) => act((v) => ({ ...v, room: r, open: r !== "projects" ? null : v.open }));

  return (
    <div className="bw-portal">
      {/* The app's own bar: whose portal it is, where you are, and who's signed in. */}
      <div className="bw-portal-bar">
        <span className="flex min-w-0 items-center gap-2 text-[13px]">
          <span aria-hidden="true" className="bw-portal-mark">D</span>
          <span className="truncate font-medium">Demo University</span>
          <span aria-hidden="true" className="text-[var(--bw-faint)]">/</span>
          <span className="truncate text-[var(--bw-muted)]">{ROOMS.find((r) => r.id === room)!.label}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2 text-[12px] text-[var(--bw-muted)]"><span className="max-sm:hidden">Prof. Dana Ruiz</span><Face name="Dana Ruiz" tone={1} /></span>
      </div>
      {tour !== null && (
        <div className="bw-portal-say">
          <p className="flex items-baseline justify-between gap-3 text-[13px]">
            <span key={tour} className="hero-rise min-w-0 truncate font-medium">{TOUR[tour].say}</span>
            <span className="shrink-0 text-[12px] text-[var(--bw-faint)] tabular-nums">{touring ? `${tour + 1} of ${TOUR.length}` : pinned ? "Yours: scroll to go on" : "Yours to try"}</span>
          </p>
          <div aria-hidden="true" className="seam mt-2" style={{ "--seam": (tour + 1) / TOUR.length } as React.CSSProperties}><span className="seam-fill" /><span className="seam-head" /></div>
        </div>
      )}
      {/* The guide: three moves, ticked as they're done. */}
      <ol aria-label="Try it" className="bw-portal-guide">
        {["Open a team's milestone", "Verify it", "See it in Showcase, Sponsors or Evidence"].map((t, i) => (
          <li key={t} className={cn("inline-flex items-center gap-2 transition-colors", guide[i] ? "text-text" : "text-muted")}>
            <span aria-hidden="true" className={cn("grid size-5 place-items-center rounded-full text-[11px] font-semibold transition-colors", guide[i] ? "bg-ok text-white dark:text-[#06240f]" : "border border-line-strong")}>{guide[i] ? <Check className="size-3" strokeWidth={3} /> : i + 1}</span>
            {t}<span className="sr-only">{guide[i] ? " (done)" : ""}</span>
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-1 md:grid-cols-[12rem_minmax(0,1fr)]">
        {/* The rooms: a sidebar on a laptop, a row of tabs on a phone. */}
        <div role="tablist" aria-label="Portal" className="bw-portal-rooms no-scrollbar flex gap-1 overflow-x-auto border-b border-line p-2 md:flex-col md:border-r md:border-b-0 md:p-3">
          {ROOMS.map((r) => (
            <button key={r.id} type="button" role="tab" aria-selected={room === r.id} onClick={() => go(r.id)}
              className="bw-portal-room">
              <span aria-hidden="true" className="bw-portal-icon"><r.icon className="size-4" /></span>
              <span className="flex flex-col leading-tight">{r.label}<span className="hidden text-[11px] font-normal text-faint md:block">{r.who}</span></span>
            </button>
          ))}
        </div>

        <div role="tabpanel" aria-label={ROOMS.find((r) => r.id === room)!.label} className={cn("bw-portal-room-view p-4 sm:p-6", tour !== null ? "min-h-[23rem]" : "min-h-[26rem]")}>
          {room === "projects" && !sub && (
            <div key="list" className="hero-rise">
              <p className="text-[12px] text-faint">ME 482 Robotics, Fall 2026</p>
              <h3 className="mt-1 text-lg font-semibold tracking-tight">Team milestones</h3>
              <p className="mt-1 text-[13px] text-muted">Each team logs what it built with the file that proves it. You saw the work; verify it.</p>
              <ul className="mt-4 flex flex-col gap-2">
                {subs.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => setOpen(s.id)} className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface-2/40 px-3.5 py-3 text-left transition hover:border-line-strong active:scale-[0.99]">
                      <span className="min-w-0 flex-1"><span className="block text-[14px] font-medium">{s.team}</span><span className="block truncate text-[12px] text-muted">{s.title}</span></span>
                      {s.verified ? <span className="inline-flex shrink-0 items-center gap-1 text-[12px] text-ok"><BadgeCheck className="size-4" aria-hidden="true" />Verified</span> : <span className="shrink-0 rounded-md border border-line px-2 py-0.5 text-[12px] text-text-2">To verify</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {room === "projects" && sub && (
            <div key={sub.id} className="hero-rise">
              <button type="button" onClick={() => setOpen(null)} className="text-[13px] text-muted hover:text-text">← All milestones</button>
              <h3 className="mt-2 text-[16px] leading-snug font-semibold">{sub.title}</h3>
              <p className="mt-1 text-[12px] text-muted">{sub.team}: {sub.members}{sub.club ? `, with ${sub.club}` : ""}{sub.sponsor ? `, sponsored by ${sub.sponsor}` : ""}</p>
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-2/50 px-2.5 py-1.5 text-[12px]"><FileText className="size-3.5" aria-hidden="true" />{sub.file}</p>
              <p className="mt-4 flex flex-wrap items-center gap-1.5 text-[12px] text-faint">ABET outcomes this work shows <span className="rounded-full border border-line px-1.5 py-px font-mono text-[10px] leading-4 font-normal whitespace-nowrap text-faint">With pilot schools</span></p>
              <ul aria-label="Outcomes" className="mt-2 flex flex-wrap gap-1.5">
                {OUTCOMES.map((o, i) => {
                  const on = sub.outcomes.includes(i);
                  return (
                    <li key={o}>
                      <button type="button" aria-pressed={on} disabled={sub.verified} onClick={() => tick(i)}
                        className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] transition disabled:opacity-60", on ? "border-brand/60 bg-brand/10 text-text" : "border-line text-muted hover:bg-hover")}>
                        {on && <Check className="size-3" aria-hidden="true" />}SO {i + 1} {o}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {sub.verified ? (
                  <p role="status" className="inline-flex items-start gap-2 text-[13px]"><span className="seal-stamp mt-px shrink-0"><Seal size={18} /></span>Verified by Prof. Dana Ruiz, on each teammate&apos;s record{sub.sponsor ? `, and sent to ${sub.sponsor} to sign off` : ""}.</p>
                ) : (
                  <button type="button" onClick={verify} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-[14px] font-semibold text-on-accent transition active:scale-95"><BadgeCheck className="size-4" aria-hidden="true" />Verify</button>
                )}
                {sub.verified && <button type="button" onClick={() => go("showcase")} className="text-[13px] font-medium text-text underline-offset-4 hover:underline">See it in the showcase →</button>}
              </div>
            </div>
          )}

          {room === "showcase" && (
            <div key="sc" className="hero-rise">
              <h3 className="text-lg font-semibold tracking-tight">What our students built, Fall 2026</h3>
              <p className="mt-1 text-[13px] text-muted">Your public page for prospective students, families and donors: only verified work, with who verified it.</p>
              <ul className="mt-4 flex flex-col divide-y divide-line rounded-xl border border-line">
                {[...mine.map((s) => s.title), START[2].title, ...SHOWN].map((t, i) => (
                  <li key={t} className={cn("flex items-center gap-2.5 px-3.5 py-2.5 text-[13px]", i < done && "font-medium")}><Seal size={16} /><span className="min-w-0 truncate">{t}</span></li>
                ))}
              </ul>
              {done === 0 && <p className="mt-3 text-[12px] text-faint">Verify a milestone in Projects and it shows up here.</p>}
            </div>
          )}

          {room === "sponsors" && (
            <div key="sp" className="hero-rise">
              <h3 className="text-lg font-semibold tracking-tight">Capstone sponsors</h3>
              <p className="mt-1 text-[13px] text-muted">Companies see their team&apos;s verified results, sign off by email with no account, and meet the students who did the work.</p>
              <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
                {SPONSORS.map((c) => {
                  const team = subs.find((s) => s.id === c.team);
                  return (
                    <li key={c.name} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 py-3 text-[13px]">
                      <span className="min-w-0"><span className="block font-medium">{c.name}</span><span className="block text-[12px] text-muted">{team ? team.team : "Choosing a team for spring"}</span></span>
                      <span className={cn("shrink-0 text-[12px] tabular-nums", verifiedTeam(c.team) ? "text-ok" : "text-faint")}>{verifiedTeam(c.team) ? `Results to sign off · met ${c.met} students` : team ? "Waiting on the team" : "—"}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {room === "evidence" && (
            <div key="ev" className="hero-rise">
              <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight">Evidence by ABET outcome <span className="rounded-full border border-line px-1.5 py-px font-mono text-[10px] leading-4 font-normal whitespace-nowrap text-faint">With pilot schools</span></h3>
              <p className="mt-1 text-[13px] text-muted">Verified work across the department, Fall 2026, counted by the ABET student outcomes (SO 1 to 7) faculty ticked. Being built with pilot schools.</p>
              <ul className="mt-4 flex flex-col gap-2">
                {evidence.map((n, i) => (
                  <li key={OUTCOMES[i]} className="grid grid-cols-[3rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-[13px] sm:grid-cols-[11rem_minmax(0,1fr)_2.5rem]">
                    <span title={`SO ${i + 1}: ${OUTCOMES[i]}`} className="truncate text-text-2"><span className="sm:hidden">SO {i + 1}</span><span className="max-sm:hidden">SO {i + 1} {OUTCOMES[i]}</span></span>
                    <span className="h-2 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-[linear-gradient(90deg,var(--brand),var(--heat-amber))] transition-[width] duration-700" style={{ width: `${(n / 60) * 100}%` }} /></span>
                    <span className={cn("text-right tabular-nums transition-colors", fresh.includes(i) && done > 0 ? "font-semibold text-ok" : "text-muted")}>{n}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => setExported(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong px-3 text-[13px] transition hover:bg-hover active:scale-95"><Download className="size-3.5" aria-hidden="true" />Download for the self-study</button>
                {exported && <span role="status" className="text-[12px] text-muted">Ready (an example: nothing downloads here).</span>}
                {done === 0 && <span className="text-[12px] text-faint">Verify a milestone in Projects and watch these move.</span>}
              </div>
            </div>
          )}

          {room === "clubs" && (
            <div key="cl" className="hero-rise">
              <h3 className="text-lg font-semibold tracking-tight">Clubs this semester</h3>
              <p className="mt-1 text-[13px] text-muted">Which clubs are active, how many students build with them, and what they made.</p>
              <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
                {clubs.map((c) => (
                  <li key={c.name} className="flex items-center justify-between gap-3 px-3.5 py-3 text-[13px]"><span className="font-medium">{c.name}</span><span className="text-muted tabular-nums">{c.members} members, {c.builds} verified builds</span></li>
                ))}
              </ul>
              <p className="mt-3 text-[12px] text-faint">Class work done with a club counts for the club too. Try Team Vega.</p>
            </div>
          )}
        </div>
      </div>
      <p className="border-t border-line px-4 py-2.5 text-[12px] text-faint sm:px-5">Example school, people, companies and numbers. Nothing here is saved.</p>
    </div>
  );
}
