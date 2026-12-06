import type { Metadata } from "next";
import { ArrowRight, Clock, FolderGit2 } from "lucide-react";
import { redirect } from "next/navigation";
import { PlaceBar, Row, Rows } from "@/components/app/workspace";
import { getViewer } from "@/lib/supabase/server";
import { askTarget, type AskProject } from "@/lib/ask-target";

export const metadata: Metadata = { title: "Ask for a signature" };

// "Ask for a signature" from Home (Linear BRA-103). It used to open /projects, which put the member on
// whichever project sorted first, at its build log. Now it asks about the project they're working on:
// with one, its Add milestone form opens with a person ready to ask; with several, "Which project?"
// first, most recently active on top; with none, add one first. What's logged but not signed yet comes
// first (BRA-110): "log it now, ask later" ends here, usually before an application.
export default async function AskPage() {
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login");
  const [own, shared, unsigned] = await Promise.all([
    supabase.from("projects").select("id, title, updated_at").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(20),
    supabase.from("project_members").select("projects(id, title, updated_at)").eq("uid", user.id).in("role", ["admin", "member"]).limit(20),
    supabase.from("milestones").select("id, title, project_id, achieved_on, projects(title)").eq("owner_id", user.id).eq("status", "draft").order("achieved_on", { ascending: false }).limit(20),
  ]);
  const drafts = (unsigned.data ?? []) as unknown as { id: string; title: string; project_id: string; projects: { title: string } | { title: string }[] | null }[];
  const projectOf = (d: (typeof drafts)[number]) => (Array.isArray(d.projects) ? d.projects[0]?.title : d.projects?.title) ?? "";
  const teamed = ((shared.data ?? []) as unknown as { projects: AskProject | AskProject[] | null }[]).flatMap((r) => (Array.isArray(r.projects) ? r.projects : r.projects ? [r.projects] : []));
  const target = askTarget([...((own.data ?? []) as AskProject[]), ...teamed]);
  if (target.kind === "none") redirect("/projects");
  if (target.kind === "one" && !drafts.length) redirect(target.href);
  const projects = target.kind === "one" ? [] : target.projects;
  return (
    <div className="mx-auto max-w-2xl">
      <PlaceBar place="projects" label="Ask for a signature" heading />
      <p className="mb-4 text-sm text-muted">Getting ready to apply? Get your best work signed: a professor, PI, mentor or your club signs what they saw, and it shows on your record.</p>
      {drafts.length > 0 && <>
        <h2 className="mb-2 text-sm font-medium">Not signed yet</h2>
        <Rows label="Not signed yet">
          {drafts.map((d) => (
            <Row key={d.id} href={`/projects/${d.project_id}#milestone-${encodeURIComponent(d.id)}`} leading={<Clock className="size-4 text-muted" aria-hidden="true" />}
              title={d.title} meta={projectOf(d)} trailing={<ArrowRight className="size-3.5 text-muted" aria-hidden="true" />} />
          ))}
        </Rows>
        <h2 className="mt-6 mb-2 text-sm font-medium">Or something new</h2>
      </>}
      {target.kind === "one" ? (
        <Rows label="Your projects">
          <Row href={target.href} leading={<FolderGit2 className="size-4 text-muted" aria-hidden="true" />} title="Add a milestone and ask" trailing={<ArrowRight className="size-3.5 text-muted" aria-hidden="true" />} />
        </Rows>
      ) : !drafts.length && <p className="mb-4 text-sm text-muted">Which project is it on? You&apos;ll pick who saw it next.</p>}
      {projects.length > 0 && <Rows label="Your projects">
        {projects.map((p) => (
          <Row key={p.id} href={`/projects/${p.id}?ask=1#milestones`} leading={<FolderGit2 className="size-4 text-muted" aria-hidden="true" />}
            title={p.title} trailing={<ArrowRight className="size-3.5 text-muted" aria-hidden="true" />} />
        ))}
      </Rows>}
    </div>
  );
}
