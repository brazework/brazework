import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { after } from "next/server";
import { cache, Suspense } from "react";
import "@/components/app/ground.css";
import { CardFace } from "@/components/cards/face";
import { Logo } from "@/components/ui";
import { inShort, withoutTitle } from "@/lib/in-short";
import { evidenceHref } from "@/lib/signed-result";
import { createClient } from "@/lib/supabase/server";
import { factsOf, isPreview, type SentCard } from "@/lib/work-card";

// A card somebody was sent (supabase/work-cards.sql): the work, a line written for them, who signed it, and a way to check. No
// account needed. Only what's public already, plus what its owner chose to add. Not indexed.
const load = cache(async (id: string): Promise<SentCard | null> => (/^[a-f0-9]{32}$/.test(id) ? ((await (await createClient()).rpc("work_card", { p_id: id })).data as SentCard | null) : null));

export async function generateMetadata({ params }: PageProps<"/w/[id]">): Promise<Metadata> {
  const c = await load((await params).id), robots = { index: false, follow: false };
  if (!c) return { title: "This card is off", robots };
  const f = factsOf(c);
  return { title: `${f.title}, by ${f.who}`, description: f.by ? `${f.result}. ${f.by} saw it and signed.` : c.project.summary.slice(0, 160), robots };
}

export default function CardPage({ params }: PageProps<"/w/[id]">) {
  return (
    <main className="app-type app-backdrop flex min-h-dvh flex-col px-4 py-6 text-text sm:px-8">
      <Link href="/" prefetch={false} aria-label="Brazework home" className="self-start"><Logo /></Link>
      <Suspense fallback={<div className="m-auto h-[34rem] w-full max-w-[27rem] shimmer rounded-3xl" aria-busy="true" />}><Card params={params} /></Suspense>
    </main>
  );
}

async function Card({ params }: { params: PageProps<"/w/[id]">["params"] }) {
  const { id } = await params, c = await load(id);
  if (!c) return <section className="m-auto max-w-md"><h1 className="text-3xl font-semibold tracking-tight">This card is off</h1><p className="mt-3 text-text-2">Its owner turned the link off, or it was mistyped.</p><Link href="/" prefetch={false} className="btn-ink mt-6 inline-flex h-11 items-center rounded-full px-5 font-medium">What is Brazework?</Link></section>;
  const agent = (await headers()).get("user-agent"), db = await createClient();
  if (!c.mine && !isPreview(agent)) after(async () => { await db.rpc("saw_card", { p_id: id }); });
  const f = factsOf(c), words = withoutTitle(c.project.title, c.project.summary), parts = inShort(words), said = (c.explained ?? []).map((x) => x.claim).filter(Boolean).slice(0, 3);
  return (
    <article className="wp-page">
      <CardFace c={f} look={c.look} big eager />
      <div className="wp-body">
        <h1 className="wp-note">{c.note || (c.for ? `${c.for.split(" ")[0]}, here's something I made.` : c.project.title)}</h1>
        <p className="wp-from">From {f.who}{c.for && `, to ${c.for}`}</p>
        {parts.length > 0 ? <dl>{parts.map((x) => <div key={x.kind}><dt>{x.kind === "broke" ? "What broke" : x.kind === "fix" ? "The fix" : "The result"}</dt><dd>{x.text}</dd></div>)}</dl> : words && <p className="wp-sum mt-6">{words}</p>}
        {said.length > 0 && <><h2>What {f.first || "they"} explained</h2><ul>{said.map((x) => <li key={x}>{x}</li>)}</ul><p className="wp-small">Torch, Brazework&apos;s AI, asked about this work and wrote down what was clear. It doesn&apos;t score anyone.</p></>}
        {(c.project.tools ?? []).length > 0 && <p className="wp-small">Made with {c.project.tools!.slice(0, 7).join(", ")}</p>}
        <p className="wp-go">{f.milestone && <Link href={evidenceHref(f.milestone)} prefetch={false}>Check the signature</Link>}{c.person.handle && <Link href={`/by/${c.person.handle}#work-${c.project.id}`} prefetch={false}>See more of {f.first ? `${f.first}'s` : "their"} work</Link>}<Link href={`/u/${c.person.id}`} prefetch={false}>Message {f.first || "them"}</Link></p>
        <p className="wp-small">{f.by ? "Green means a person who saw this result signed it, with their name on it. It isn't a test of the skill or an identity check." : "Nobody has signed this yet. It's in its maker's own words."}</p>
      </div>
    </article>
  );
}
