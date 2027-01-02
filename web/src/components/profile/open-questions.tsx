import { ReadyButton } from "@/components/ready-button";
import Link from "next/link";
import { Ember } from "@/components/ember/ember";
import { closeQuestion } from "@/lib/opportunity-actions";
import { getViewer } from "@/lib/supabase/server";

// What people asked your record that nothing signed answers yet (supabase/opportunities.sql): the clearest
// sign of what to get signed next. Never says who asked. Nothing shows when there's nothing to answer.
export type OpenQuestion = { id: string; question: string; missing: string; found: "no" | "partly"; times: number; created_at: string };

export async function OpenQuestions({ limit = 3 }: { limit?: number }) {
  const { supabase, user } = await getViewer();
  if (!user) return null;
  const { data } = await supabase.rpc("my_open_questions");
  const rows = ((data ?? []) as OpenQuestion[]).slice(0, limit);
  if (!rows.length) return null;
  return (
    <section aria-labelledby="open-questions" className="mt-6">
      <h2 id="open-questions" className="text-[1.0625rem] font-semibold tracking-[-0.015em]">Asked about your work, and not signed yet</h2>
      <ul className="mt-3 grid gap-3 md:grid-cols-2">
        {rows.map((r) => (
          <li key={r.id} data-open-question className="flex flex-col rounded-2xl border border-dashed border-[color-mix(in_oklab,var(--wait)_55%,var(--line))] bg-surface p-5">
            <p className="text-[1.0625rem] leading-snug font-medium text-balance">{r.question}</p>
            <p className="mt-1.5 text-[max(13px,0.875rem)] text-muted">{r.times > 1 ? `Asked ${r.times} times. ` : ""}{r.missing ? `What would answer it: ${r.missing}.` : r.found === "partly" ? "Your signed work answers part of it." : "Nothing signed answers it yet."}</p>
            <div className="mt-4 flex items-center gap-2">
              <Link href={`/copilot?q=${encodeURIComponent(`Someone asked my record: "${r.question}" Help me get work signed that answers it.`)}`} className="btn-ink inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium"><Ember size={16} /> Get this signed</Link>
              <form action={closeQuestion}><input type="hidden" name="id" value={r.id} /><ReadyButton className="h-10 rounded-lg px-3 text-sm text-muted transition hover:bg-hover hover:text-text">Not for me</ReadyButton></form>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
