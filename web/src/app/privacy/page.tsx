import type { Metadata } from "next";
import Link from "next/link";
import { BwSite } from "@/components/home/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How Brazework handles your data, in plain language.",
};

// A plain-language account of what Brazework does with data today. Every line here has to stay true
// to the code: change the page when the behavior changes.
const SECTIONS: { h: string; items: string[] }[] = [
  {
    h: "What Brazework keeps",
    items: [
      "What you give it: your profile, posts, replies, projects, milestones and their evidence links, messages, clubs and the events you RSVP to.",
      "Your LinkedIn profile link, if you add it (it's optional). It is private: no other member can read it, and it isn't shown on your profile or your record. Brazework stores the link only; it doesn't read or copy anything from LinkedIn.",
      "When you add a proof link from Google Docs or Drive, GitHub, YouTube, Vimeo, Loom or arXiv, Brazework asks that site, as a stranger would, for the page's title and whether it opens without signing in, so it can warn you before a signer hits a locked page. Only the link is sent; nothing of yours is read from your account there.",
      "Brazework never pulls records from your school. Nothing about you comes from a registrar, a transcript or a student system.",
      "Brazework counts views of your profile so you can see your own analytics.",
    ],
  },
  {
    h: "Who sees your work",
    items: [
      "New milestones are private by default. They show on your profile only if you choose to show them.",
      "Work is signed by someone who saw it, or verified by an officer of the club you sent it to. It is never signed by you, a teammate on the project or Torch. The page shows who signed, their role and when. If they signed by email, it also says what kind of address they used.",
      "Verified companies can search public verified work only. Messages they send land in your Requests, and you choose whether to reply.",
      "If you let companies find you, Torch, our AI agent, suggests your signed work for what a company asked for. The company sees the work and the signer's role. It learns your name, photo and headline only when you say yes to that company. You can turn this off on Opportunities, and write to us to ask how you were suggested or to correct your record.",
      "Challenge entries are seen by the sponsor. Winners are shown publicly once the sponsor announces them.",
    ],
  },
  {
    h: "Torch, the AI agent",
    items: [
      "Torch drafts; you approve. It never posts, sends, verifies or saves anything without your tap.",
      "When you ask Torch something, your request and the Brazework data it needs to answer are sent to Anthropic's API to generate the reply.",
      "When you ask Torch to research something, Anthropic searches the public web for it. Torch is told to leave your name and your record out of the search.",
      "The goal you pick before you have an account stays in your browser until you finish signing up. Then it's saved to your account, and only you see it unless you choose to show it.",
      "When Torch plans your week, it searches the web for your goal and field. If you send a team the link it makes, we count when it's opened, and only you see the name, email and note of anyone who answers.",
      "When Torch interviews you about your work, your answers and what you share are sent to Anthropic's API to write the next question and your card. A company that invited you sees them only after you press Send, and you can turn a card's link off.",
      "You choose whether any of your answers show on a proof page, and you can take them off again.",
      "If you connect an AI tool to your Brazework (Settings → Your tools), it can read but not change anything, unless you turn on \"Can post\" for it. Then it can post build updates and send milestones to your club to verify, and each one shows which tool sent it. It never edits or deletes anything, and you can revoke it at any time.",
    ],
  },
  {
    h: "Your controls",
    items: [
      "Download your data from Settings: a JSON file with what you've put on Brazework, plus links to your files.",
      "Delete your account from Settings. What you authored is removed; the verification log keeps an anonymized record so clubs' history stays consistent.",
      "Choose who can message you in Settings. Block and report anyone from your conversation with them; you can unblock them in Settings.",
    ],
  },
  {
    h: "Payments",
    items: [
      "Your record, signing and student clubs are free. Plus is optional. Card payments are handled by Stripe: Stripe sees your card and email; Brazework stores only whether Plus is on and until when, never card details.",
      "Your data lives with Supabase (the database and your uploaded files) and the site runs on Vercel. Both are under contract to keep it private and to delete it when we ask.",
      "Cookies: one keeps you signed in, and a few small ones remember your side of the app, your theme and what you've dismissed. No advertising or cross-site tracking cookies, so there's nothing to consent to and no banner.",
    ],
  },
  // Only while error monitoring is switched on (lib/sentry.ts, FIX-55): the page stays true to the code.
  ...(process.env.NEXT_PUBLIC_SENTRY_DSN
    ? [{
        h: "When something breaks",
        items: [
          "If a page fails, Brazework sends an error report to Sentry so we can fix it: what failed and where in our code, the page's address without anything after the ?, your browser, and your member ID.",
          "Never your email, your messages, what you typed, or your cookies.",
        ],
      }]
    : []),
];

export default function PrivacyPage() {
  return (
    <BwSite>
    <main>
      <div className="mx-auto max-w-2xl px-5 pt-36 pb-20 sm:px-6">
        <h1 className="bw-display text-[clamp(2.4rem,6vw,3.6rem)]">How Brazework handles your data</h1>
        <p className="mt-5 text-[1rem] leading-relaxed text-muted">The short version, in plain language. It describes what Brazework does today. The rules for using Brazework are in the <Link href="/terms" className="underline hover:text-text">Terms of Service</Link>.</p>
        {SECTIONS.map((s) => (
          <section key={s.h} className="mt-10">
            <h2 className="text-lg font-semibold tracking-tight">{s.h}</h2>
            <ul className="mt-3 flex flex-col gap-3">
              {s.items.map((t) => (
                <li key={t} className="flex gap-3 text-[0.9375rem] leading-relaxed text-text-2">
                  <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-text-2" aria-hidden="true" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="mt-12 border-t border-line pt-6 text-sm text-faint">
          Questions: <a href="mailto:hello@brazework.com" className="hover:text-text">hello@brazework.com</a> · <Link href="/terms" className="hover:text-text">Terms</Link> · <Link href="/" className="hover:text-text">Back to Brazework</Link>
        </p>
      </div>
    </main>
    </BwSite>
  );
}
