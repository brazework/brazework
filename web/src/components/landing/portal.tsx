"use client";
import { BadgeCheck, Building2, Check, Download, FileText, FolderKanban, Globe, Users } from "lucide-react";
import { useState } from "react";
import { Seal } from "@/components/app/verified-seal";
import { cn } from "@/lib/forge";

// /schools: try the portal (2026-11-27; not a learning platform since 2026-11-29, BRA-8). A working
// model of a school's Brazework, in five rooms the way faculty and offices use it: the class's
// projects, the public showcase, capstone sponsors, the dean's evidence and student life's clubs.
// Verify a team's milestone (ticking the ABET outcomes it shows) and the showcase, the sponsor's
// sign-off, the evidence and the club's numbers change with it. Ticking outcomes at verification is
// being built with pilot schools (the Evidence room says so). A guide at the top walks the three
// moves. Example school, people, companies and numbers; nothing here is saved.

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

export function Portal() {
  const [room, setRoom] = useState<Room>("projects");
  const [subs, setSubs] = useState(START);
  const [open, setOpen] = useState<string | null>(null);
  const [fresh, setFresh] = useState<number[]>([]);
  const [exported, setExported] = useState(false);
  const sub = subs.find((s) => s.id === open);
  const mine = subs.filter((s) => s.verified && s.id !== "c");
  const done = mine.length;
  const guide = [!!open || done > 0, done > 0, done > 0 && room !== "projects"];

  const evidence = BASE.map((n, i) => n + mine.filter((s) => s.outcomes.includes(i)).length);
  const clubs = CLUBS.map((c) => ({ ...c, builds: c.builds + mine.filter((s) => s.club === c.name).length }));
  const verifiedTeam = (id: string | null) => !!id && subs.some((s) => s.id === id && s.verified);

  const tick = (i: number) => setSubs((all) => all.map((s) => s.id === open ? { ...s, outcomes: s.outcomes.includes(i) ? s.outcomes.filter((x) => x !== i) : [...s.outcomes, i].sort() } : s));
  const verify = () => {
    setSubs((all) => all.map((s) => (s.id === open ? { ...s, verified: true } : s)));
    setFresh(sub ? sub.outcomes : []);
  };
  const go = (r: Room) => { setRoom(r); if (r !== "projects") setOpen(null); };

  return (
    <div className="overflow-hidden rounded-[1.5rem] border border-line bg-surface story-device">
      {/* The guide: three moves, ticked as they're done. */}
      <ol aria-label="Try it" className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line bg-surface-2/50 px-4 py-3 text-[13px] sm:px-5">
        {["Open a team's milestone", "Verify it", "See it in Showcase, Sponsors or Evidence"].map((t, i) => (
          <li key={t} className={cn("inline-flex items-center gap-2 transition-colors", guide[i] ? "text-text" : "text-muted")}>
            <span aria-hidden="true" className={cn("grid size-5 place-items-center rounded-full text-[11px] font-semibold transition-colors", guide[i] ? "bg-ok text-white dark:text-[#06240f]" : "border border-line-strong")}>{guide[i] ? <Check className="size-3" strokeWidth={3} /> : i + 1}</span>
            {t}<span className="sr-only">{guide[i] ? " (done)" : ""}</span>
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-1 md:grid-cols-[12rem_minmax(0,1fr)]">
        {/* The rooms: a sidebar on a laptop, a row of tabs on a phone. */}
        <div role="tablist" aria-label="Portal" className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line p-2 md:flex-col md:border-r md:border-b-0 md:p-3">
          <p className="hidden px-2 pt-1 pb-2 text-[12px] font-semibold md:block">Demo University</p>
          {ROOMS.map((r) => (
            <button key={r.id} type="button" role="tab" aria-selected={room === r.id} onClick={() => go(r.id)}
              className={cn("flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[14px] transition active:scale-[0.98]", room === r.id ? "bg-hover font-medium text-text" : "text-muted hover:bg-hover hover:text-text")}>
              <r.icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="flex flex-col leading-tight">{r.label}<span className="hidden text-[11px] font-normal text-faint md:block">{r.who}</span></span>
            </button>
          ))}
        </div>

        <div role="tabpanel" aria-label={ROOMS.find((r) => r.id === room)!.label} className="min-h-[26rem] p-4 sm:p-5">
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
                  <p role="status" className="inline-flex items-start gap-2 text-[13px]"><BadgeCheck className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden="true" />Verified by Prof. Dana Ruiz, on each teammate&apos;s record{sub.sponsor ? `, and sent to ${sub.sponsor} to sign off` : ""}.</p>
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
              <p className="mt-1 text-[13px] text-muted">Verified work across the department, Fall 2026, counted by the outcomes faculty ticked. Being built with pilot schools.</p>
              <ul className="mt-4 flex flex-col gap-2">
                {evidence.map((n, i) => (
                  <li key={OUTCOMES[i]} className="grid grid-cols-[3rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-[13px] sm:grid-cols-[11rem_minmax(0,1fr)_2.5rem]">
                    <span className="truncate text-text-2"><span className="sm:hidden">SO {i + 1}</span><span className="max-sm:hidden">SO {i + 1} {OUTCOMES[i]}</span></span>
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
