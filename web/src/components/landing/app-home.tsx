import { BadgeCheck, Bell, Check, Folder, House, Inbox, Search, Users } from "lucide-react";
import { cn } from "@/lib/forge";

// The iPhone app's Home (BRA-88), drawn for the landing's iPhone (iphone.tsx) to match the real
// SwiftUI screen (ios/Forge/Features/Home/HomeHero.swift, RecordLine.swift, Design/Forge.swift):
// the dark forge band with the day, a greeting and your avatar, the seam, your signed results as a
// balance with the twelve-week line, Log a result and Ask to sign, the result that was just signed,
// and the floating tab bar. A screen is 300 px wide for a 402 pt iPhone, so every iOS size here is
// × 0.746. Example content only: nothing on this page reads a record.

// Running totals at the end of each of the last 12 weeks: 2 before the window, 8 signed in it,
// the last one the result Torch just sent out.
const POINTS = [2, 2, 2, 3, 3, 3, 3, 5, 5, 6, 9, 10];

export function AppHome({ result, children, className }: { result: { title: string; signer: string }; children?: React.ReactNode; className?: string }) {
  const total = POINTS[POINTS.length - 1], gained = total - POINTS[0];
  return (
    <div className={cn("flex h-full flex-col bg-bg", className)}>
      <div className="min-h-0 flex-1 overflow-hidden px-3 pt-[50px]">
        <div className="overflow-hidden rounded-[21px] border border-line bg-surface shadow-[0_6px_12px_rgba(0,0,0,0.05)]">
          <Band />
          <div className="bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--brand)_7%,transparent),transparent_46%)] px-[15px] pt-[11px] pb-[6px]">
            <p className="text-[10px] text-muted">Signed results on your record</p>
            <p className="mt-0.5 flex items-baseline gap-2">
              <span className="text-[45px] leading-none font-light tracking-[-0.05em] tabular-nums">{total}</span>
              <span className="text-[10px] text-muted"><span className="font-medium text-ok">+{gained}</span> in 12 weeks</span>
            </p>
          </div>
          <Line />
          <div className="flex justify-between px-[15px] pt-0.5 font-mono text-[8px] text-faint" aria-hidden="true"><span>Sep 14</span><span>Oct 26</span><span>This week</span></div>
          <div aria-hidden="true" className="flex gap-1.5 px-[15px] pt-[9px] pb-[12px]">
            <span className="inline-flex h-[30px] items-center rounded-full bg-accent px-3 text-[11px] font-medium text-on-accent">Log a result</span>
            <span className="inline-flex h-[30px] items-center rounded-full border border-line bg-surface px-3 text-[11px] font-medium">Ask to sign</span>
          </div>
        </div>
        {/* What was just signed, the way Record lists a signed result. */}
        <div className="mt-2.5 flex gap-2 rounded-[16px] border border-line bg-surface px-3 py-2.5">
          <span aria-hidden="true" className="mt-0.5 grid size-[15px] shrink-0 place-items-center rounded-full bg-ok text-white"><Check className="size-[10px]" strokeWidth={3} /></span>
          <span className="min-w-0">
            <span className="block text-[11.5px] leading-snug font-semibold">{result.title}</span>
            <span className="mt-0.5 block text-[10px] text-ok">Signed by {result.signer}</span>
          </span>
        </div>
        {children}
      </div>
      <TabBar />
    </div>
  );
}

// The band: dark in light and dark mode alike, lit from below, with the seam along its foot.
function Band() {
  return (
    <div className="relative overflow-hidden px-[15px] pt-[12px] pb-[14px]" style={{ background: "radial-gradient(60% 90% at 84% 118%, rgba(255,133,43,0.9), rgba(255,133,43,0.3) 50%, transparent 72%), radial-gradient(50% 80% at 20% 125%, rgba(214,71,23,0.8), rgba(214,71,23,0.25) 50%, transparent 72%), radial-gradient(30% 50% at 55% 110%, rgba(255,217,156,0.7), transparent 72%), linear-gradient(#100a07, #1c110b 55%, #3b1a0b)" }}>
      <div className="flex items-start gap-1.5">
        <div className="min-w-0 flex-1">
          <p className="text-[9.5px] font-medium text-[#f3c9a8]">Today</p>
          <p className="mt-0.5 text-[20px] leading-[1.1] font-light tracking-[-0.03em] text-[#fff8f1]">Good morning</p>
        </div>
        {[Search, Bell].map((Icon, k) => (
          <span key={k} aria-hidden="true" className="relative grid size-[30px] place-items-center rounded-full border border-[rgba(255,170,110,0.3)] bg-white/[0.08] text-[#fff8f1]">
            <Icon className="size-[12px]" strokeWidth={2} />
            {k === 1 && <span className="absolute top-[5px] right-[6px] size-[6px] rounded-full border-[1.5px] border-[#1a100b] bg-[#ff8a3d]" />}
          </span>
        ))}
        {/* Your avatar: on the phone it opens your profile, Edit profile and Settings. */}
        <span aria-hidden="true" className="grid size-[30px] place-items-center rounded-full border-[1.5px] border-[rgba(255,170,110,0.45)] bg-[#2a1a12] text-[10px] font-medium text-[#fff8f1]">YO</span>
      </div>
      {/* A few sparks, held still. */}
      <span aria-hidden="true" className="absolute bottom-[14px] left-[58%] size-[3px] rounded-full bg-[#ffd9a6] shadow-[0_0_6px_2px_rgba(255,140,51,0.5)]" />
      <span aria-hidden="true" className="absolute bottom-[30px] left-[44%] size-[2.5px] rounded-full bg-[#ffd9a6] shadow-[0_0_6px_2px_rgba(255,140,51,0.5)]" />
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,176,104,0.55)_20%,#ffd7a8_55%,rgba(255,176,104,0.55)_85%,transparent)] shadow-[0_0_6px_rgba(255,150,70,0.6)]" />
    </div>
  );
}

// The record line: the same monotone curve as the app and the web (record-curve.tsx), never dipping,
// running on flat to the edge, with the dot on this week.
function Line() {
  const w = 270, h = 64, n = POINTS.length, lo = Math.min(...POINTS), hi = Math.max(...POINTS);
  const pts = POINTS.map((v, i) => [(i / (n - 1)) * (w - 16), 9 + (1 - (v - lo) / (hi - lo)) * (h * 0.8 - 9)] as const);
  const line = `${smooth(pts)} L${w},${pts[n - 1][1]}`;
  const [dx, dy] = pts[n - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="block w-full text-ok" aria-hidden="true">
      <defs><linearGradient id="app-home-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity="0.2" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill="url(#app-home-fill)" />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={dx} cy={dy} r="7.5" fill="currentColor" opacity="0.16" />
      <circle cx={dx} cy={dy} r="4.5" fill="currentColor" stroke="var(--surface)" strokeWidth="1.5" />
    </svg>
  );
}

// Fritsch–Carlson monotone cubic, as RecordLine.smooth in the app.
function smooth(p: (readonly [number, number])[]) {
  const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
  const m = p.map((_, i) => (i === 0 ? d[0] : i === p.length - 1 ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  d.forEach((s, i) => {
    if (s === 0) { m[i] = 0; m[i + 1] = 0; return; }
    const a = m[i] / s, b = m[i + 1] / s, t = a * a + b * b;
    if (t > 9) { const k = 3 / Math.sqrt(t); m[i] = k * a * s; m[i + 1] = k * b * s; }
  });
  let path = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const dx = (p[i + 1][0] - p[i][0]) / 3;
    path += ` C${p[i][0] + dx},${p[i][1] + m[i] * dx} ${p[i + 1][0] - dx},${p[i + 1][1] - m[i + 1] * dx} ${p[i + 1][0]},${p[i + 1][1]}`;
  }
  return path;
}

// The floating tab bar, as iOS 26 draws it: glass, the place you're in held in a soft capsule.
function TabBar() {
  const tabs = [[House, "Home"], [Folder, "Projects"], [Users, "Clubs"], [BadgeCheck, "Record"], [Inbox, "Inbox"]] as const;
  return (
    <div aria-hidden="true" className="mx-[14px] mb-[22px] flex h-[46px] shrink-0 items-center justify-between rounded-full border border-line bg-surface/80 px-1 shadow-[0_6px_18px_rgba(0,0,0,0.08)] backdrop-blur-md">
      {tabs.map(([Icon, name], k) => (
        <span key={name} className={cn("flex h-[38px] flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[7.5px] font-medium", k === 0 && "bg-surface-2")}>
          <Icon className="size-[15px]" strokeWidth={1.8} />{name}
        </span>
      ))}
    </div>
  );
}
