import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Ember } from "@/components/ember/ember";
import type { OpenQuestion } from "@/components/profile/open-questions";
import { wantsToTalk } from "@/lib/career";
import { myCareer } from "@/lib/career-load";
import { myOpportunities } from "@/lib/opportunities";
import { proofIds, shown } from "@/lib/role-match";
import { getViewer } from "@/lib/supabase/server";

// Torch's one suggestion on Home: the most useful thing your record can do today, already worked out. In
// order: a company that wants to talk, an opening your signed work speaks to, a question someone asked your
// record that it couldn't answer. Nothing to say, nothing shown.
export async function NextMove() {
  const { supabase, user } = await getViewer();
  const [o, c] = await Promise.all([myOpportunities(), myCareer()]);
  const yes = wantsToTalk(c?.intros ?? []);
  if (yes) return <Move title={`${yes.answer_name || yes.company} wants to talk`} body={`They opened the work you sent ${yes.company}${yes.answer_words ? ` and wrote: "${yes.answer_words.slice(0, 140)}"` : "."}`} href="/opportunities#show" go="Write back" />;
  if (!user || !o?.on) return null;
  const talk = o.list.find((x) => x.role.my_state === "talking");
  if (talk) return <Move title={`${talk.role.org_name} wants to talk`} body={`They read the proof you sent for ${talk.role.title}.`} href="/messages" go="Open messages" />;
  const best = o.list.find((x) => !x.role.my_state && shown(x.match) > 0);
  if (best) {
    const f = o.facts.find((x) => x.id === proofIds(best.match)[0]);
    const n = shown(best.match), need = best.match.needs.find((x) => x.results.length)?.need;
    return <Move title={`${best.role.org_name} needs what you've had signed`} body={`${best.role.title}: "${f?.title}" shows ${need}${n > 1 ? ` and ${n - 1} more they ask for` : ""}. The note is written, ready for you to read and send.`} href={`/opportunities#role-${best.role.id}`} go="See it and send" />;
  }
  if (c?.plan?.move && !c.done) return <Move title={c.plan.move.title} body={`Your one thing this week. ${c.plan.move.how}`} href="/opportunities" go="See the plan" />;
  if (c && !c.goal && o.facts.length) return <Move title="Where are you headed?" body="Tell Torch, and it finds what teams there ask for, what you can already prove, and what to do this week." href="/opportunities" go="Pick a goal" />;
  const { data } = await supabase.rpc("my_open_questions");
  const q = ((data ?? []) as OpenQuestion[])[0];
  if (q) return <Move title="Someone asked your record something it couldn't answer" body={`"${q.question}"${q.missing ? ` What would answer it: ${q.missing}.` : ""}`} href={`/copilot?q=${encodeURIComponent(`Someone asked my record: "${q.question}" Help me get work signed that answers it.`)}`} go="Get this signed" />;
  return null;
}

function Move({ title, body, href, go }: { title: string; body: string; href: string; go: string }) {
  return (
    <section aria-label="Torch's suggestion" data-next-move className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-3xl border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-6">
      <Ember size={40} className="shrink-0" />
      <div className="min-w-0 flex-1 basis-64">
        <h2 className="text-[18px] leading-snug font-medium tracking-[-0.015em]">{title}</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-muted">{body}</p>
      </div>
      <Link href={href} className="btn-ink inline-flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-medium">{go} <ArrowRight className="size-4" aria-hidden="true" /></Link>
    </section>
  );
}
