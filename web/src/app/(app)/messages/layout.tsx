import { Suspense } from "react";
import { LiveRefresh } from "@/components/app/live-refresh";
import { Skeleton } from "@/components/app/page-ui";
import { PlaceBar, btnCls } from "@/components/app/workspace";
import { PenSquare } from "lucide-react";
import Link from "next/link";
import { loadConversations, loadGroups } from "./data";
import { ConvList, PaneSwitch } from "./messages-client";

// Two panes on desktop (list + thread); one at a time on phones.
export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[1680px]">
      <LiveRefresh tables={["conversations", "messages", "chats", "chat_messages"]} delay={250} />
      {/* Chats redesign (2026-11-30): the same slim bar as Record, Projects and Torch (wide screens; a
          phone keeps every pixel for the conversation). */}
      <PlaceBar place="inbox" label="Chats" className="mb-4 hidden md:flex" actions={<Link href="/network?tab=suggested" className={btnCls}><PenSquare /> New message</Link>} />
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
