import { FolderGit2 } from "lucide-react";
import { EmptyState } from "@/components/app/page-ui";
import { dbFeatures } from "@/lib/db-features";
import { getViewer } from "@/lib/supabase/server";
import { looksOf } from "../../feed/look";
import Link from "next/link";
import { WorkLook } from "@/components/app/work-look";
import { ProjectEditor, type ProjectView } from "../../u/[id]/profile-client";
import "./club-projects.css";

// The club's own projects (Linear FIX-264, supabase/club-projects.sql). Every owner and admin of the
// club starts and runs them; their teammates build on them like on a personal project. A private one
// shows its card only, like on a profile. Nothing shows to a member until there's one.
// A class (supabase/school-portal.sql) is the same, except any student in it starts a class project.
// `startOnly`: just the New project button, for a page that lists the projects itself (a class's groups).
export async function ClubProjects({ cid, name, lead, interests, isClass = false, member = false, startOnly = false }: { cid: string; name: string; lead: boolean; interests: string[]; isClass?: boolean; member?: boolean; startOnly?: boolean }) {
  const starts = lead || (isClass && member);
  const f = await dbFeatures();
  if (!f.clubProjects) return null;
  if (startOnly) return starts ? <span className="[&>button]:h-8 [&>button]:rounded-full [&>button]:px-3 [&>button]:text-[max(12px,0.8125rem)]"><ProjectEditor interests={interests} stack={f.projectTools} specsOn={false} club={{ id: cid, name, isClass }} /></span> : null;
  const { supabase } = await getViewer();
  const { data } = await supabase.from("projects").select(`id, title, summary, status, year, tags, private, updated_at${f.projectTools ? ", tools" : ""}`)
    .eq("community_id", cid).order("created_at", { ascending: false }).limit(60);
  const rows = (data ?? []) as unknown as Omit<ProjectView, "details" | "link">[];
  if (!rows.length && !starts) return null;
  // The write-up and link, where this viewer may read them (row-level security hides a private one's).
  const { data: det } = rows.length
    ? await supabase.from("project_details").select("project_id, details, link").in("project_id", rows.map((r) => r.id))
    : { data: [] };
  const details = new Map(((det ?? []) as { project_id: string; details: string; link: string }[]).map((d) => [d.project_id, d]));
  const projects: ProjectView[] = rows.map((r) => ({ ...r, details: details.get(r.id)?.details ?? null, link: details.get(r.id)?.link ?? null }));

  const looks = f.projectFiles ? await looksOf(supabase, rows.map((r) => r.id)) : {};

  return (
    <section id="projects" aria-label={isClass ? "Class projects" : "Club projects"} className="mt-6 scroll-mt-24 first:mt-0">
      <div className="mb-2.5 flex min-h-8 items-center justify-between gap-3">
        <h2 className="text-[max(13px,0.875rem)] font-semibold tracking-[-0.01em]">Projects{projects.length > 0 && <span className="ml-2 rounded-md bg-raised px-1.5 text-[11px] leading-5 font-normal text-text-2 tabular-nums">{projects.length}</span>}</h2>
        {starts && <span className="[&>button]:h-8 [&>button]:rounded-full [&>button]:px-3 [&>button]:text-[max(12px,0.8125rem)]"><ProjectEditor interests={interests} stack={f.projectTools} specsOn={false} club={{ id: cid, name, isClass }} /></span>}
      </div>
      {projects.length > 0
        ? (
          // Small tiles, the work first (2026-12-31): the club's projects are a wall, not a list of Portfolio pieces, so the feed stays near.
          <ul className="cp-wall">
            {projects.map((p) => { const look = looks[p.id]; return (
              <li key={p.id} data-words={!look || undefined}>
                <Link href={`/projects/${p.id}`} className="cp-tile">
                  {look && <span className="cp-look"><WorkLook look={look} alt={p.title} /></span>}
                  <span className="cp-say glass-over"><b>{p.title}</b><span>{p.status === "completed" ? `Completed${p.year ? ` ${p.year}` : ""}` : p.private ? "In progress · private" : "In progress"}</span></span>
                </Link>
              </li>
            ); })}
          </ul>
        )
        : isClass
          ? <EmptyState icon={<FolderGit2 className="size-6" />} title="No class projects yet" body="Start your group's project here. Log milestones with their proof, and your professor verifies them. It shows on your record with the class and the term." />
          : <EmptyState icon={<FolderGit2 className="size-6" />} title="No club projects yet" body="Start one for the club, then add the members building it from the project page. Their work shows on their profiles too." />}
    </section>
  );
}
