import { Check } from "lucide-react";
import { JORDAN } from "./cases";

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
        <div className="talk-card routes-card">
          <p className="talk-tag">Your card</p>
          <p className="talk-ask">{JORDAN.work}</p>
          <p className="mt-1.5 text-[15.5px] text-[#51473f]">{JORDAN.name}, {JORDAN.role.toLowerCase()}</p>
          <p className="mt-5 flex items-center gap-2 border-t border-[#ebe2d8] pt-4 text-[15.5px]"><Check aria-hidden="true" className="size-4 shrink-0 text-[#15703a]" />Explained to Torch</p>
        </div>
        <svg className="routes-lines" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 150C55 150 45 50 100 50" /><path d="M0 150H100" /><path d="M0 150C55 150 45 250 100 250" />
        </svg>
        <ol className="routes-to">{ROUTES.map((r) => <li key={r.title}><h3 className="fp-h3">{r.title}</h3><p>{r.body}</p></li>)}</ol>
      </figure>
      <p className="fp-small">Example card. We&rsquo;re starting with jobs and internships. Challenges, hackathons and sponsorships open to everyone next.</p>
    </>
  );
}
