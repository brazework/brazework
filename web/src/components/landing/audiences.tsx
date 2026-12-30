import { FileText, Lock, Megaphone, CalendarDays, Link2, Eye, Check } from "lucide-react";
import { Seal } from "@/components/app/verified-seal";
import { BuildScene } from "@/components/home/build-scene";
import type { Audience } from "./audience-page";
import { Bubble, Face, Pill, Row, Screen } from "./screens";

// What the /for/* pages say (2026-11-27). Each step is what the product does today, told as one
// member's week; the screens are examples drawn in the app's look (screens.tsx), on an iPhone whose
// Dynamic Island opens when a signature lands or someone looks (iphone.tsx). No prices.

export const STUDENTS: Audience = {
  id: "students",
  promise: "Free for every student, always.",
  film: {
    build: "rover",
    callouts: { path: "Finds its own way", lidar: "Sees 900 points a turn", cost: "Mapped the whole yard" },
    beats: [
      { say: "It worked. Then the semester ended.", more: "The rover crossed the yard on its own, 48 times out of 50. A month later the parts were back in a drawer." },
      { say: "So get it signed while they remember.", more: "The professor who stood in that yard reads what you did and signs their name to it.", sheet: { where: "CS 485 Mobile Robotics, Fall 2026", work: "The rover’s planner reached 48 of 50 goals in a cluttered yard, with no collisions", signer: "Prof. Iyer", role: "CS 485 professor", date: "Nov 14, 2026" } },
      { say: "Two years on, it still works for you.", more: "Your record answers questions about it, and shows you the openings it fits." },
    ],
  },
  title: "Keep proof of what you built.",
  lead: "Save your projects, research and club work in one record. Ask a professor or club officer who saw it to sign. Share the signed result when you apply for what’s next.",
  cta: { label: "Start your record", href: "/signup" },
  second: { label: "See how it works", href: "/#how" },
  storyH: "From class project to signed result",
  steps: [
    { title: "Start your record", body: "Add a project with a link, a photo or one sentence.",
      screen: <Screen title="Welcome, Maya" sub="Your record"><div className="flex flex-col gap-2"><Row><span className="flex-1">ME 482 Robotics</span><Pill>Project</Pill></Row><Row><span className="flex-1">CS 485 Mobile Robotics</span><Pill>Project</Pill></Row><Row><span className="flex-1">Rocketry flight computer</span><Pill on>Signed</Pill></Row></div></Screen> },
    { title: "Log the milestone", island: { lead: <FileText />, trail: "Asked" }, body: "Describe what you contributed and attach a file that shows the result.",
      screen: <Screen title="New milestone" sub="ME 482 Robotics"><p className="text-[15px] leading-snug font-semibold">Made our robot arm 2.3 seconds faster per part</p><Row className="mt-3"><FileText className="size-4 text-muted" aria-hidden="true" /><span>cycle-test-500-runs.csv</span></Row><span className="mt-4 inline-flex h-9 items-center rounded-lg bg-accent px-3.5 text-[13px] font-semibold text-on-accent">Ask Prof. Dana Ruiz to sign</span></Screen> },
    { title: "Your professor signs it", island: { lead: <Seal size={20} />, title: "Prof. Dana Ruiz signed it", sub: "ME 482 · now on your record", trail: "Signed" }, body: "Your professor reviews the evidence and signs for your part. The signed result goes on your record.",
      screen: <Screen title="Signed" sub="ME 482 Robotics"><div className="flex flex-col items-start gap-3"><Seal size={44} /><p className="text-[15px] leading-snug font-semibold">Made our robot arm 2.3 seconds faster per part</p><p className="text-[13px] text-muted">Signed by Prof. Dana Ruiz, ME 482, Fall 2026</p><Row className="w-full"><Check className="size-4 text-ok" aria-hidden="true" /><span>Your part: trajectory planning</span></Row></div></Screen> },
    { title: "Take it everywhere", island: { lead: <Eye />, title: "Northwind Aero viewed your work", sub: "Found searching “robotics, signed”", trail: "1 view" }, body: "Share a signed result on LinkedIn, your résumé or a job application. Signed work can also help recruiters find you.",
      screen: <Screen title="Your record"><Row><Link2 className="size-4 text-muted" aria-hidden="true" /><span className="font-mono text-[12px]">brazework.com/v/8f2k4q</span></Row><Row className="mt-2"><Check className="size-4 text-ok" aria-hidden="true" /><span>Added to LinkedIn</span></Row><Row className="mt-2"><Eye className="size-4 text-muted" aria-hidden="true" /><span>Viewed by Northwind Aero</span></Row></Screen> },
  ],
  facts: ["Your record and every signature are free, always.", "You choose what others can see.", "Your record is yours after you graduate. Move your sign-in to a personal email and keep it."],
  extra: <BuildScene />,
  close: "Start with one project you’re proud of.",
};

export const PROFESSIONALS: Audience = {
  id: "professionals",
  promise: "Free to start.",
  film: {
    build: "cluster",
    callouts: { lb: "No downtime on launch day", p99: "118 ms at 5,000 requests a second", db: "Moved without losing a row" },
    beats: [
      { say: "You shipped it. The ticket closed.", more: "Nobody writes down who kept the site up, or whose idea it was. Six months later you’re trying to remember for a review." },
      { say: "Someone on your team saw it.", more: "They sign from their work email, with no account. You choose what’s ever public.", sheet: { where: "Northwind Aero, platform team", work: "Cut CI from 22 to 9 minutes with a shared build cache", signer: "R. Okoro", role: "Staff engineer", date: "Aug 22, 2026" } },
      { say: "Change jobs. Keep the proof.", more: "Your next review, your next raise and your next company all start from work somebody signed." },
    ],
  },
  title: "Keep a record of what you shipped.",
  lead: "Save the work you can share and ask a coworker, lead or client who saw it to sign by email. Bring signed results to a review, promotion conversation or your next job.",
  cta: { label: "Start as a professional", href: "/signup?goal=job" },
  second: { label: "See Plus", href: "/plus" },
  storyH: "From a shipped result to your next review",
  steps: [
    { title: "Log what you shipped", body: "Describe a launch, migration or test you helped deliver. Use details and evidence you have permission to share.",
      screen: <Screen title="New milestone" sub="Northwind Aero"><p className="text-[15px] leading-snug font-semibold">Cut CI from 22 to 9 minutes with a shared build cache</p><Row className="mt-3"><FileText className="size-4 text-muted" aria-hidden="true" /><span>ci-before-after.png</span></Row><Row className="mt-2"><Lock className="size-4 text-muted" aria-hidden="true" /><span className="flex-1">Private until you choose</span><Pill on>Private</Pill></Row></Screen> },
    { title: "Your team signs it", island: { lead: <Seal size={20} />, title: "R. Okoro signed it", sub: "From a Northwind Aero work email", trail: "Signed" }, body: "A coworker, tech lead or client signs from their work email, with no account needed. The signature says where it came from.",
      screen: <Screen title="Signed" sub="Just now"><div className="flex flex-col items-start gap-3"><Seal size={44} /><p className="text-[15px] leading-snug font-semibold">Cut CI from 22 to 9 minutes with a shared build cache</p><Row className="w-full"><Face name="R. Okoro" /><span className="min-w-0"><span className="block font-medium">R. Okoro, Staff Engineer</span><span className="block text-[12px] text-muted">Signed from a Northwind Aero work email</span></span></Row></div></Screen> },
    { title: "Ready for review season", body: "Gather signed results from a date range for a performance review or promotion case.",
      screen: <Screen title="Review packet" sub="January to June"><div className="flex flex-col gap-2">{[["Cut CI from 22 to 9 minutes", "R. Okoro"], ["Billing on the new ledger, no downtime", "S. Iqbal"], ["On-call runbook adopted by 3 teams", "L. Brandt"]].map(([w, b], i) => <Row key={w}><Face name={b} tone={i} /><span className="min-w-0"><span className="block truncate font-medium">{w}</span><span className="block text-[12px] text-muted">Signed by {b}</span></span></Row>)}</div></Screen> },
    { title: "It moves with you", island: { lead: <Eye />, title: "Acme Robotics looked at your record", sub: "3 companies in the last 90 days", trail: "3" }, body: "Take your record when you change jobs. Plus shows which verified companies viewed your profile in the last 90 days.",
      screen: <Screen title="Companies that looked" sub="Last 90 days"><div className="flex flex-col gap-2">{["Acme Robotics", "Hartwell Labs", "Quarry Systems"].map((c, i) => <Row key={c}><Face name={c} tone={i + 1} /><span className="flex-1">{c}</span><Eye className="size-4 text-muted" aria-hidden="true" /></Row>)}<span className="mt-1"><Pill>With Plus</Pill></span></div></Screen> },
  ],
  facts: ["Nothing is public until you choose, so work for your employer never shows by accident.", "The people who sign never pay and never need an account.", "Start free. Plus adds more Torch each day and names verified companies that viewed your profile in the last 90 days."],
  close: "Start with one result from work.",
};

export const CLUBS: Audience = {
  id: "clubs",
  promise: "Free for every club and member, always.",
  film: {
    build: "avionics",
    callouts: { imu: "Ben wrote the flight code", pyro: "Maya wired the charges", frame: "Cara laid up the airframe" },
    beats: [
      { say: "Thirty people. One rocket.", more: "Everybody saw it fly. Hardly anybody knows who did what." },
      { say: "Officers sign for each part.", more: "Every member leaves with proof of the piece that was theirs.", sheet: { where: "Rocketry Club, Spring 2026", work: "The flight computer fired both parachutes on all four test flights", signer: "A. Novak", role: "Club president", date: "May 9, 2026" } },
      { say: "Members graduate. The work stays.", more: "Next year’s team can see what was built, and who to ask about it." },
    ],
  },
  title: "Give club members credit for what they build.",
  lead: "Plan events, share announcements and chat with members in one place. Officers can sign project contributions, giving members proof of their work to keep when the project ends.",
  cta: { label: "Bring your club", href: "/#pilot" },
  second: { label: "Join as a member", href: "/signup" },
  storyH: "A week in a club on Brazework",
  steps: [
    { title: "Invite your members", body: "Invite members with a link. Officers, roles and the member list live in one place.",
      screen: <Screen title="Rocketry Club" sub="34 members"><div className="flex flex-col gap-2">{[["J. Reyes", "Safety officer"], ["Cara Diaz", "Officer"], ["Maya Chen", "Member"], ["Ben Adler", "Member"]].map(([n, r], i) => <Row key={n}><Face name={n} tone={i} /><span className="flex-1">{n}</span><span className="text-[12px] text-muted">{r}</span></Row>)}</div></Screen> },
    { title: "Events, announcements and chat", island: { lead: <CalendarDays />, trail: "18 going" }, body: "Post an event and members RSVP. Announcements reach everyone, and the club has its own chat and feed.",
      screen: <Screen title="This week" sub="Rocketry Club"><div className="rounded-2xl border border-line bg-surface-2/50 p-3.5"><p className="inline-flex items-center gap-1.5 text-[12px] text-muted"><CalendarDays className="size-3.5" aria-hidden="true" />Saturday, 10:00, Range B</p><p className="mt-1 text-[15px] font-semibold">Static fire test</p><p className="mt-2 text-[12px] text-muted">18 going</p></div><Row className="mt-2.5"><Megaphone className="size-4 text-muted" aria-hidden="true" /><span>Bring safety glasses on Saturday.</span></Row></Screen> },
    { title: "Officers sign what members build", island: { lead: <Seal size={20} />, title: "J. Reyes verified it", sub: "Rocketry Club · Maya Chen’s flight", trail: "Verified" }, body: "A member asks the club to verify a milestone with its proof. An officer signs it, and it goes on the member's record.",
      screen: <Screen title="Asked to verify" sub="From Maya Chen"><p className="text-[15px] leading-snug font-semibold">Level 1 flight: 1,140 m apogee, both charges fired on time</p><Row className="mt-3"><FileText className="size-4 text-muted" aria-hidden="true" /><span>flight-log-0412.csv</span></Row><Row className="mt-2"><Seal size={18} /><span>Verified by J. Reyes, safety officer</span></Row></Screen> },
    { title: "Torch drafts the busywork", body: "See activity, signed work and upcoming events in one weekly brief. Torch can draft an update for an officer to review and publish.",
      screen: <Screen title="Weekly brief" sub="Rocketry Club"><div className="grid grid-cols-3 gap-2 text-center">{[["9", "verified builds"], ["21", "active members"], ["2", "events"]].map(([n, l]) => <div key={l} className="rounded-xl border border-line bg-surface-2/50 px-1 py-2.5"><p className="text-xl font-semibold tabular-nums">{n}</p><p className="text-[10px] leading-tight text-muted">{l}</p></div>)}</div><div className="mt-3"><Bubble>Draft: Great week, nine builds verified. Static fire on Saturday!</Bubble></div><span className="mt-2.5 inline-flex h-8 items-center rounded-lg bg-accent px-3 text-[12px] font-semibold text-on-accent">Publish</span></Screen> },
    { title: "Sponsors and companies see it", body: "Sponsorships and challenge prizes go to the club and its winners in full. Companies meet the members who win.",
      screen: <Screen title="Challenge" sub="Sponsored by Northwind Aero"><p className="text-[15px] leading-snug font-semibold">Lightest airframe to survive a 20 g landing</p><Row className="mt-3"><Check className="size-4 text-ok" aria-hidden="true" /><span>Prizes go to the winners in full</span></Row><Row className="mt-2"><Eye className="size-4 text-muted" aria-hidden="true" /><span>Northwind Aero sees 9 verified builds</span></Row></Screen> },
  ],
  facts: ["Free for every club and member, always.", "Sponsorships and prizes go to the club and its winners in full.", "Nothing is verified without an officer's name on it."],
  close: "Bring your next club project to Brazework.",
};
