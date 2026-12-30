import { Suspense } from "react";
import { LiveRefresh } from "@/components/app/live-refresh";
import { Skeleton } from "@/components/app/page-ui";
import { PlaceBarCounted } from "@/components/app/place-tabs-counted";
import { PlaceBar, btnCls } from "@/components/app/workspace";
import { barTabs } from "@/lib/places";
import { PenSquare } from "lucide-react";
import Link from "next/link";
import { loadConversations, loadGroups } from "./data";
import { ConvList, PaneSwitch } from "./messages-client";

const BAR = "mb-4 hidden md:flex";

// Two panes on desktop (list + thread); one at a time on phones.
export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[1680px]">
      <LiveRefresh tables={["conversations", "messages", "chats", "chat_messages"]} delay={250} />
      {/* Chats is a tab of Clubs, so it wears Clubs' bar (wide screens; a phone keeps every pixel for the
          conversation, and its Clubs button leads back). */}
      <Suspense fallback={<PlaceBar place="opportunities" label="Opportunities" active="chats" tabs={barTabs("opportunities", "chats")} className={BAR} />}>
        <PlaceBarCounted place="opportunities" label="Opportunities" active="chats" className={BAR} actions={<Link href="/network?tab=suggested" className={btnCls}><PenSquare /> New message</Link>} />
      </Suspense>
      <PaneSwitch
        list={
          <Suspense fallback={<Skeleton className="h-full min-h-96" />}>
            <List />
          </Suspense>
        }
      >
        {children}
      </PaneSwitch>
    </div>
  );
}

async function List() {
  const [{ convs, requestsOn }, { on, groups }] = await Promise.all([loadConversations(), loadGroups()]);
  return <ConvList convs={convs} requestsOn={requestsOn} groups={on ? groups : null} />;
}
