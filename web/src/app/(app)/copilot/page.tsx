import type { Metadata } from "next";
import { Suspense } from "react";
import { WaitingDrafts } from "@/components/drafts/waiting-drafts";
import { TorchRoom } from "@/components/torch/chat/room";
import { copilotEnabled } from "@/lib/copilot";
import { listChats, loadChat } from "@/lib/copilot-chats";
import { presetFromQuery } from "@/lib/copilot-presets";
import { torchDid } from "@/lib/torch-work-actions";
import { torchNews } from "@/lib/torch-news";
import { requestTime } from "@/lib/forge";
import { loadDay } from "../feed/load";

export const metadata: Metadata = { title: "Torch" };

// Torch's page: one conversation (components/torch/chat/room.tsx). Old links land in it: ?q= is asked, ?chat= opens
// that one. Opened on its own, it carries on with the conversation from earlier today, if there was one.
export default function CopilotPage({ searchParams }: PageProps<"/copilot">) {
  return <Suspense fallback={<div aria-busy="true" className="tr" />}><Torch searchParams={searchParams} /></Suspense>;
}

const TODAY = 12 * 36e5;
async function Torch({ searchParams }: { searchParams: PageProps<"/copilot">["searchParams"] }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 500) : "", asked = typeof sp.chat === "string" ? sp.chat : "";
  const [day, torch, chats, did, news] = await Promise.all([loadDay(), copilotEnabled(), listChats(), torchDid(), torchNews()]);
  const last = chats[0] && requestTime() - Date.parse(chats[0].updated_at) < TODAY ? chats[0].id : "";
  // With something to show, it opens on that; the last conversation is one tap away.
  const id = q ? "" : asked || (did.length || news.length ? "" : last);
  const { profile, student, clubs, noProjects, move, askLinkedin, told } = day;
  return <TorchRoom me={{ first: profile.first_name, fresh: noProjects, torch }} move={move} facts={{ student, clubs, askLinkedin, told, field: profile.field ?? null }} chats={chats} did={did.slice(0, 6)} news={news} initial={id ? await loadChat(id) : null}
    q={q} preset={q ? presetFromQuery(sp) : null} drafts={<Suspense key="drafts" fallback={null}><WaitingDrafts /></Suspense>} />;
}
