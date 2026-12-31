import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { WorksWith } from "@/components/app/works-with";
import { PageHeader, Skeleton } from "@/components/app/page-ui";
import { listApiTokens } from "@/lib/api-tokens";
import { dbFeatures } from "@/lib/db-features";
import { oauthEnabled } from "@/lib/mcp-oauth";
import { env } from "@/lib/env";
import { EMBER_DAILY_LIMIT } from "@/lib/pricing";
import { getViewer } from "@/lib/supabase/server";
import { ToolsHub } from "./tools-client";

export const metadata: Metadata = { title: "Your tools" };

// Settings → Your tools (Linear FIX-78): connect Brazework to the AI coding tools you already build
// with (Claude Code, Cursor, Codex, Windsurf, Zed) through Brazework's MCP server.
export default function ToolsPage() {
  return (
    <div className="mx-auto max-w-2xl lg:max-w-4xl">
      <PageHeader tour="ai-tools" title="Your tools" subtitle={<>Connect the AI tool you already use to draft updates and milestones from your work. Projects also accept evidence links and files from any field. <Link href="/ai" className="font-medium text-text-2 underline-offset-4 hover:underline">The guide</Link> has what to ask, by field.</>} />
      <WorksWith />
      <Suspense fallback={<Skeleton className="mt-6 h-[520px]" />}>
        <Tools />
      </Suspense>
    </div>
  );
}

async function Tools() {
  const { supabase, user, profile } = await getViewer();
  if (!user) redirect("/login?next=/settings/tools");
  const f = await dbFeatures();
  if (!f.mcp) return <p className="mt-6 text-sm text-muted">Connecting tools isn&apos;t switched on yet.</p>;
  // Your projects, for the GitHub Actions workflow (which project its drafts go to).
  // Your projects and clubs, for the GitHub Actions workflow (which project its drafts go to, and
  // which club, if any, is asked to verify them).
  const [{ data: projects }, { data: clubs }] = f.mcpWorkflows ? await Promise.all([
    supabase.from("projects").select("id, title").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(50),
    supabase.from("community_members").select("community_id, communities(name)").eq("uid", user.id).limit(50),
  ]) : [{ data: [] }, { data: [] }];
  const clubList = ((clubs ?? []) as unknown as { community_id: string; communities: { name: string } | null }[]).map((c) => ({ id: c.community_id, name: c.communities?.name ?? c.community_id }));
  // One allowance for Torch and connected tools (supabase/mcp-allowance.sql): what a tool adds counts here too.
  const allowance = await supabase.rpc("torch_allowance");
  const a = allowance.error ? null : (allowance.data as { used: number; daily: number });
  return <>
    {a && <p className="mt-6 text-sm text-muted">Today: {a.used} of {a.daily} Torch used, shared between Torch and what your tools add. {a.daily === EMBER_DAILY_LIMIT.free ? <Link href="/pricing" className="text-text underline-offset-4 hover:underline">Plus has {EMBER_DAILY_LIMIT.plus} a day.</Link> : "Refills at midnight UTC."}</p>}
    <ToolsHub tokens={await listApiTokens()} endpoint={`${env.siteUrl}/api/mcp`} writes={f.mcpWrites} drafts={f.mcpWorkflows}
    projects={(projects ?? []) as { id: string; title: string }[]} clubs={clubList} field={profile?.field ?? ""} signIn={f.mcpOauth && (await oauthEnabled())} />
  </>;
}
