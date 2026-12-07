import { Search } from "lucide-react";
import Link from "next/link";
import { Panel } from "@/components/app/page-ui";
import { Row, Rows, SectionHead } from "@/components/app/workspace";
import { Avatar } from "@/components/ui";
import { dbFeatures } from "@/lib/db-features";
import { timeAgo } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { searchHref, type SavedSearch } from "@/lib/talent-alert";
import { loadConversations } from "../messages/data";

// A company's hiring home (Linear BRA-126): the top of /org for a company, where its recruiters land.
// One search box into Find builders, then the people they're talking to and their saved searches, each
// a row into the full page. Events and challenges follow on /org as before.
export async function HiringHome({ orgName, verified }: { orgName: string; verified: boolean }) {
  if (!verified)
    return (
      <div className="mt-6" data-testid="hiring-home">
        <Panel className="text-sm text-muted">Find builders opens once {orgName} is verified by its email domain. You can post events in the meantime.</Panel>
      </div>
    );
  const { supabase, user } = await getViewer();
  const f = await dbFeatures();
  const [{ convs }, saved] = await Promise.all([
    loadConversations(),
    f.talentAlerts && user
      ? supabase.from("talent_searches").select("id, name, filters, alert").eq("uid", user.id).order("created_at").limit(6).then((r) => (r.data ?? []) as SavedSearch[])
      : Promise.resolve([] as SavedSearch[]),
  ]);
  const people = convs.slice(0, 5);
  const unread = convs.filter((c) => c.unread).length;

  return (
    <div className="mt-6" data-testid="hiring-home">
      <form action="/talent" className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 focus-within:border-line-strong">
        <Search className="size-4 shrink-0 text-faint" />
        <input name="q" placeholder="Search signed work: STM32, CAD, thermal model, PCB…" aria-label="Search signed work" className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint" />
        <button className="h-8 rounded-lg bg-accent px-3 text-xs font-medium text-on-accent">Search</button>
      </form>
      <p className="mt-2 px-1 text-xs text-faint">Every result was signed by someone who saw the work: faculty, a club officer or a sponsor.</p>

      <div className="mt-8 grid grid-cols-1 gap-8 xl:grid-cols-2">
        <section aria-labelledby="hiring-people">
          <SectionHead id="hiring-people" title="Candidates you're talking to" count={convs.length} note={unread ? `${unread} new` : undefined}
            action={<Link href="/messages" className="text-[13px] text-muted hover:text-text">All chats</Link>} />
          {people.length ? (
            <Rows label="Candidates you're talking to">
              {people.map((c) => {
                const name = `${c.other.firstName} ${c.other.lastName}`.trim() || "A member";
                const waiting = c.status === "request" && c.startedByMe;
                return (
                  <Row key={c.id} href={`/messages/${c.id}`}
                    leading={<Avatar first={c.other.firstName} last={c.other.lastName} size={32} src={c.other.avatar} />}
                    title={<>{name}{c.unread && <span className="ml-2 rounded-md bg-accent px-1.5 text-[11px] text-on-accent">New</span>}</>}
                    meta={waiting ? "Waiting for them to accept your request" : `${c.lastFromMe ? "You: " : ""}${c.lastBody}`}
                    columns={c.lastAt ? <span>{timeAgo(c.lastAt)}</span> : undefined} />
                );
              })}
            </Rows>
          ) : (
            <Panel className="p-4 text-sm text-muted">Message someone from <Link href="/talent" className="underline underline-offset-2">Find builders</Link>; your conversations show up here.</Panel>
          )}
        </section>

        <section aria-labelledby="hiring-saved">
          <SectionHead id="hiring-saved" title="Saved searches" count={saved.length}
            action={<Link href="/talent" className="text-[13px] text-muted hover:text-text">Find builders</Link>} />
          {saved.length ? (
            <Rows label="Saved searches">
              {saved.map((s) => <Row key={s.id} href={searchHref(s.filters)} title={s.name} meta={s.alert ? "New signed work by email on Fridays" : "Friday email off"} />)}
            </Rows>
          ) : (
            <Panel className="p-4 text-sm text-muted">Search, then <span className="font-medium text-text-2">Save search</span>: new signed work that matches comes by email on Fridays.</Panel>
          )}
        </section>
      </div>
    </div>
  );
}
