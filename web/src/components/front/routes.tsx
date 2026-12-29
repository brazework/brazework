import { JORDAN } from "./cases";
import { Seal } from "@/components/home/braid";

// One card, three ways to an opportunity. All three are in the app today: a company's link (/check), a card you
// send (/work/receipts), and a company's search of signed work (/talent).
// Challenges, hackathons and sponsorships for everyone aren't open yet, and the line under it says so.
const ROUTES = [
  { title: "A company invites you", body: "You applied for a job or an internship. Their link lets you show one piece of work, so the interview is about that." },
  { title: "You send your card", body: "You found something you want. Send the card to any company, and turn the link off whenever you like." },
  { title: "A company finds you", body: "Ask someone who saw the work to sign it, and choose to show it. Companies search signed work, and can message you about it." },
];

export function Routes() {
  return (
    <>
      <figure className="routes">
        <div className="bw-record routes-card">
          <p className="text-[13.5px] text-[var(--bw-muted)]">Your card</p>
          <p className="mt-2 text-[clamp(1.4rem,2.4vw,1.75rem)] leading-[1.15] font-[420] tracking-[-0.03em]">{JORDAN.work}</p>
          <p className="mt-1.5 text-[15px] text-[var(--bw-muted)]">{JORDAN.name}, {JORDAN.role.toLowerCase()}</p>
          <p className="mt-5 flex items-center gap-2 border-t border-[var(--bw-hair)] pt-4 text-[14.5px] text-[var(--accent-bw)]"><Seal size={18} />Explained to Torch</p>
        </div>
        <svg className="routes-lines" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 150C55 150 45 50 100 50" /><path d="M0 150H100" /><path d="M0 150C55 150 45 250 100 250" />
        </svg>
        <ol className="routes-to">{ROUTES.map((r) => <li key={r.title}><h3>{r.title}</h3><p>{r.body}</p></li>)}</ol>
      </figure>
      <p className="mx-auto mt-8 max-w-[42rem] text-center text-[14px] leading-relaxed text-pretty text-[var(--bw-muted)]">Example card. We&rsquo;re starting with jobs and internships. Challenges, hackathons and sponsorships open to everyone next.</p>
    </>
  );
}
