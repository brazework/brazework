import { buildLikeHref } from "@/components/open/open-card";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { OpenMark } from "@/components/open/open-card";
import { OpenStory } from "@/components/open/open-story";
import { MadeWith } from "@/components/projects/made-with";
import { openMade, openProject, openProjectsOn } from "@/lib/open-projects";
import { getViewer } from "@/lib/supabase/server";
import "@/components/open/open.css";
import "../../projects/[id]/project.css";

export const metadata: Metadata = { title: "Open project", robots: { index: false } };

// A real public project, up close (lib/open-projects.ts): their photos, what went wrong and what fixed it, and where it came from.
export default function OpenProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  return <Suspense fallback={<div className="h-[28rem] shimmer rounded-[1.5rem]" aria-hidden="true" />}><Body params={params} /></Suspense>;
}

async function Body({ params }: { params: Promise<{ slug: string }> }) {
  const p = openProject((await params).slug);
  const { user } = await getViewer();
  if (!user) redirect("/login");
  if (!p || !openProjectsOn()) notFound();
  return (
    <div className="mx-auto w-full max-w-[var(--page)] pb-20">
      <Link href="/explore" className="mb-3 inline-flex min-h-10 items-center gap-2 text-sm text-muted hover:text-text"><ArrowLeft aria-hidden="true" className="size-4" /> Explore</Link>
      <section aria-label="Project" className="pj">
        <OpenStory p={p}><OpenMark /><h1>{p.title}</h1><p className="op-what">{p.what}</p></OpenStory>
      </section>
      <MadeWith made={openMade(p)} />
      <p className="op-credit pane">Made by {p.maker}, who aren’t members of Brazework and haven’t signed anything here. Words are ours, from <a href={p.source.href} target="_blank" rel="noopener noreferrer">{p.source.label}</a>. Photos are theirs, resized, under <a href={p.licence.href} target="_blank" rel="noopener noreferrer">{p.licence.name}</a>.</p>
      <div className="op-yours pane"><p><b>Building something like this?</b><span>Show what broke and how you fixed it. Someone who saw it work can sign it.</span></p><span className="op-go"><Link href={buildLikeHref(p)} className="btn-ink pj-main">Build one like this</Link><Link href="/projects" className="pj-main op-quiet">Add your project</Link></span></div>
    </div>
  );
}
