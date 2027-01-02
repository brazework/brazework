import type { Metadata } from "next";
import { FolderGit2, Lock } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/app/page-ui";
import { Row, Rows, SectionHead } from "@/components/app/workspace";
import { dbFeatures, milestoneCols } from "@/lib/db-features";
import { getViewer } from "@/lib/supabase/server";
import { WaitingDrafts } from "@/components/drafts/waiting-drafts";
import { Board, type Mine } from "./board";
import { looksOf } from "../feed/look";
import { copilotEnabled } from "@/lib/copilot";
import { parseVouch, vouchRole } from "@/lib/proof-graph";
import { classesAmong, signerRole } from "@/lib/signed-result";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  return (
    <div className="mx-auto max-w-[var(--page)]">
      <Suspense fallback={<><Skeleton className="h-72 rounded-3xl" /><Skeleton className="mt-12 h-96 rounded-3xl" /></>}>
        <Yours searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

// Your own projects, and the ones others added you to. Everyone's signed work is in Explore, so an old link with a topic or
// a tool in it goes there.
async function Yours({ searchParams }: { searchParams: PageProps<"/projects">["searchParams"] }) {
  const sp = await searchParams;
  for (const k of ["q", "topic", "tool"]) if (typeof sp[k] === "string" && sp[k]) redirect(`/explore?q=${encodeURIComponent(sp[k].slice(0, 80))}`);
  // Shared from a phone or the browser button (app/manifest.ts, components/work/ways-in.tsx): it fills the box, and saves nothing.
  const one = (k: string) => (typeof sp[k] === "string" ? sp[k].slice(0, 1500) : ""), said = one("add") || one("title"), link = one("link");
  const given = [said, link && !said.includes(link) ? link : ""].filter(Boolean).join("\n");
  const { supabase, user, profile } = await getViewer();
  if (!user || !profile) redirect("/login");
  const { milestones: msOn, projectFiles: filesOn, projectAccess: accessOn } = await dbFeatures();

  // Your builds: every project of yours (private too), with where it stands on the way to proof.
  const [{ data: myRows }, copilot, { data: sharedRows }] = await Promise.all([
    supabase.from("projects").select("id, title, summary, status, private, updated_at").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(20),
    copilotEnabled(),
    // Projects others added you to (step 55): as an admin, a teammate or a viewer.
    accessOn ? supabase.from("project_members").select("role, projects(id, title, summary, status, private, owner_first:profiles!projects_owner_id_fkey(first_name, last_name))").eq("uid", user.id).order("added_at", { ascending: false }).limit(20) : Promise.resolve({ data: [] }),
  ]);
  type SharedRow = { role: "admin" | "member" | "viewer"; projects: { id: string; title: string; summary: string; status: string; private: boolean; owner_first: { first_name: string; last_name: string } | null } | null };
  const shared = ((sharedRows ?? []) as unknown as SharedRow[]).filter((r) => r.projects);
  const myIds = ((myRows ?? []) as unknown as { id: string }[]).map((r) => r.id);
  type M = { id: string; project_id: string; title: string; status: string; private: boolean; reviewer_name: string; reviewer_role: string | null; vouched_by: string; community_name: string; community_id: string | null };
  const [{ data: ms }, { data: ups }, looks] = myIds.length ? await Promise.all([
    msOn ? supabase.from("milestones").select(await milestoneCols()).in("project_id", myIds).order("achieved_on", { ascending: false }).limit(1000) : Promise.resolve({ data: [] }),
    supabase.from("posts").select("project_id, body").in("project_id", myIds).order("created_at", { ascending: false }).limit(500),
    looksOf(supabase, myIds),
  ]) : [{ data: [] }, { data: [] }, {} as Awaited<ReturnType<typeof looksOf>>];
  const classes = await classesAmong(supabase, ((ms ?? []) as unknown as M[]).map((m) => m.community_id));
  const mine: Mine[] = ((myRows ?? []) as unknown as { id: string; title: string; summary: string; private: boolean }[]).map((r) => {
    const here = ((ms ?? []) as unknown as M[]).filter((m) => m.project_id === r.id), s = here.find((m) => m.status === "verified"), v = s?.vouched_by ? parseVouch(s.vouched_by) : null;
    return {
      id: r.id, title: r.title, summary: r.summary, private: r.private, look: looks[r.id] ?? null,
      signed: s ? { id: s.id, title: s.title, by: (v?.name || s.reviewer_name || "Someone who saw it").trim(), role: (v && vouchRole(v)) || [signerRole(s.reviewer_role, !!s.community_id && classes.has(s.community_id)), s.community_name].filter(Boolean).join(", "), open: !s.private && !r.private } : null,
      signedCount: here.filter((m) => m.status === "verified").length,
      waiting: here.find((m) => m.status === "pending" || m.status === "disputed")?.title ?? null,
      latest: (((ups ?? []) as { project_id: string; body: string }[]).find((u) => u.project_id === r.id)?.body ?? "").split(/\n|(?<=[.!?])\s/)[0].slice(0, 140),
    };
  });
  return (
    <>
      <header className="pb-top"><h1>Projects</h1><p>{mine.length ? "Add to one, or start another. It shows on your portfolio." : "Everything you build lives here."}</p></header>
      <div className="mb-5 empty:hidden"><WaitingDrafts quiet /></div>
      <Board projects={mine} files={filesOn} torch={copilot} start={given} />
      {shared.length > 0 && <SharedWithYou rows={shared} />}
    </>
  );
}

// Projects you were added to, with what you can do on each.
const SHARED_ROLE = { admin: "Admin", member: "Teammate", viewer: "Viewer" } as const;
function SharedWithYou({ rows }: { rows: { role: "admin" | "member" | "viewer"; projects: { id: string; title: string; summary: string; private: boolean; owner_first: { first_name: string; last_name: string } | null } | null }[] }) {
  return (
    <section aria-labelledby="shared-title" className="mt-12">
      <SectionHead id="shared-title" title="Shared with you" count={rows.length} />
      <Rows label="Projects shared with you">
        {rows.map(({ role, projects: p }) => p && (
          <Row key={p.id} href={`/projects/${p.id}`}
            leading={<span className="grid size-7 place-items-center rounded-md border border-line text-text-2"><FolderGit2 className="size-3.5" /></span>}
            title={p.title}
            meta={`${`${p.owner_first?.first_name ?? ""} ${p.owner_first?.last_name ?? ""}`.trim() || "A member"}’s project${p.summary ? ` · ${p.summary}` : ""}`}
            columns={<>{p.private && <span className="inline-flex items-center gap-1"><Lock className="size-3" /> Private</span>}<span className="rounded-md border border-line px-1.5 leading-5">{SHARED_ROLE[role]}</span></>} />
        ))}
      </Rows>
    </section>
  );
}
