import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/app/page-ui";
import { dbFeatures } from "@/lib/db-features";
import { requestTime } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { loadPieces } from "./load";
import { OPEN_PROJECTS, openProjectsOn } from "@/lib/open-projects";
import { Wall } from "./wall";
import "./explore.css";

// Explore (2026-12-31, Josh): signed projects have a place of their own, apart from the feed and from your own projects.
export const metadata: Metadata = { title: "Explore" };

export default function ExplorePage() {
  return (
    <div className="ex">
      <header className="ex-top"><h1>Explore</h1><p>What people are building across science, engineering and medicine. Signed by the people who saw it.</p></header>
      <Suspense fallback={<Skeleton className="h-[30rem] rounded-2xl" />}><Body /></Suspense>
    </div>
  );
}

async function Body() {
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login?next=/explore");
  const f = await dbFeatures();
  const pieces = f.milestones ? await loadPieces(supabase, { tools: f.projectTools, files: f.projectFiles }) : [];
  return <Wall open={openProjectsOn() ? OPEN_PROJECTS : []} pieces={pieces} me={user.id} today={new Date(requestTime()).toISOString().slice(0, 10)} demo={process.env.NODE_ENV !== "production"} />;
}
