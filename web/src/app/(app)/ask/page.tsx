import type { Metadata } from "next";
import { ArrowRight, FolderGit2 } from "lucide-react";
import { redirect } from "next/navigation";
import { PlaceBar, Row, Rows } from "@/components/app/workspace";
import { getViewer } from "@/lib/supabase/server";
import { askTarget, type AskProject } from "@/lib/ask-target";

export const metadata: Metadata = { title: "Ask for a signature" };

// "Ask for a signature" from Home (Linear BRA-103). It used to open /projects, which put the member on
// whichever project sorted first, at its build log. Now it asks about the project they're working on:
// with one, its Add milestone form opens with a person ready to ask; with several, "Which project?"
// first, most recently active on top; with none, add one first.
export default async function AskPage() {
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login");
  const [own, shared] = await Promise.all([
    supabase.from("projects").select("id, title, updated_at").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(20),
    supabase.from("project_members").select("projects(id, title, updated_at)").eq("uid", user.id).in("role", ["admin", "member"]).limit(20),
  ]);
  const teamed = ((shared.data ?? []) as unknown as { projects: AskProject | AskProject[] | null }[]).flatMap((r) => (Array.isArray(r.projects) ? r.projects : r.projects ? [r.projects] : []));
  const target = askTarget([...((own.data ?? []) as AskProject[]), ...teamed]);
  if (target.kind === "none") redirect("/projects");
  if (target.kind === "one") redirect(target.href);
  return (
    <div className="mx-auto max-w-2xl">
      <PlaceBar place="projects" label="Ask for a signature" heading />
      <p className="mb-4 text-sm text-muted">Which project is it on? You&apos;ll pick who saw it next.</p>
      <Rows label="Your projects">
        {target.projects.map((p) => (
          <Row key={p.id} href={`/projects/${p.id}?ask=1#milestones`} leading={<FolderGit2 className="size-4 text-muted" aria-hidden="true" />}
            title={p.title} trailing={<ArrowRight className="size-3.5 text-muted" aria-hidden="true" />} />
        ))}
      </Rows>
    </div>
  );
}
