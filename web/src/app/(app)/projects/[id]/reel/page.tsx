import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { dbFeatures, milestoneCols, postSelect } from "@/lib/db-features";
import type { Post } from "@/lib/forge";
import type { MediaItem } from "@/lib/media";
import { buildReel } from "@/lib/reel";
import { requestTime } from "@/lib/forge";
import { pickUrl } from "@/lib/work-card";
import { getViewer } from "@/lib/supabase/server";
import type { Milestone } from "../../../u/[id]/milestones";
import { ReelPlayer } from "./player";

export const metadata: Metadata = { title: "Project reel" };

// The project reel (Linear FIX-68): the build told as a timeline, from its real updates, photos and
// video, specs, tools, team and the milestones its club verified. Same access as the
// project page: a private project's reel is only for its owner.
export default function ReelPage({ params }: PageProps<"/projects/[id]/reel">) {
  return <Suspense fallback={<div className="fixed inset-0 z-[90] bg-black" />}><Reel params={params} /></Suspense>;
}

type P = { id: string; title: string; summary: string; status: "in_progress" | "completed"; year: number | null; private: boolean; owner_id: string; created_at: string; tools?: string[]; profiles: { first_name: string; last_name: string } | null };

async function Reel({ params }: { params: PageProps<"/projects/[id]/reel">["params"] }) {
  const { id } = await params;
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login");
  const f = await dbFeatures();
  const { data } = await supabase.from("projects").select(`id, title, summary, status, year, private, owner_id, created_at, profiles!projects_owner_id_fkey(first_name, last_name)${f.projectTools ? ", tools" : ""}`).eq("id", id).maybeSingle();
  const p = data as unknown as P | null;
  const own = p?.owner_id === user.id;
  // A private project's reel is for the people on it (step 55: owner, admins, teammates and viewers).
  const { data: role } = p?.private && !own && f.projectAccess ? await supabase.rpc("project_role", { p_project: id, p_uid: user.id }) : { data: null };
  if (!p || (p.private && !own && !role)) notFound();

  const [det, ms, ups, teamRes, pics] = await Promise.all([
    supabase.from("project_details").select(f.projectSpecs ? "details, specs" : "details").eq("project_id", id).maybeSingle(),
    f.milestones ? supabase.from("milestones").select(await milestoneCols()).eq("project_id", id).eq("status", "verified").order("reviewed_at", { ascending: false }).limit(20) : Promise.resolve({ data: [] }),
    supabase.from("posts").select(await postSelect()).eq("project_id", id).eq("status", "visible").order("created_at", { ascending: true }).limit(200),
    f.verification ? (f.projectAccess ? supabase.from("project_members").select("profiles(first_name, last_name)").eq("project_id", id).neq("role", "viewer").limit(10) : supabase.from("project_members").select("profiles(first_name, last_name)").eq("project_id", id).limit(10)) : Promise.resolve({ data: [] }),
    f.projectFiles ? supabase.from("project_files").select("id, name").eq("project_id", id).eq("kind", "file").order("id", { ascending: false }).limit(40) : Promise.resolve({ data: [] }),
  ]);
  const details = (det.data as unknown as { details?: string; specs?: { label: string; value: string }[] } | null) ?? {};
  // Proof shows what others may see: verified, and public unless it's your own reel.
  const proof = ((ms.data ?? []) as unknown as Milestone[]).filter((m) => own || !m.private);
  const posts = (ups.data ?? []) as unknown as Post[];
  const name = (q: { first_name: string; last_name: string } | null) => `${q?.first_name ?? ""} ${q?.last_name ?? ""}`.trim();
  const owner = name(p.profiles) || "A Brazework member";

  const reel = buildReel({
    title: p.title, summary: p.summary ?? "", writeup: details.details ?? "", status: p.status, year: p.year,
    owner, club: proof[0]?.community_name ?? null,
    team: ((teamRes.data ?? []) as unknown as { profiles: { first_name: string; last_name: string } | null }[]).map((t) => name(t.profiles)).filter(Boolean),
    tools: p.tools ?? [], specs: (details.specs ?? []).filter((s) => s.label && s.value),
    started: p.created_at,
    photos: ((pics.data ?? []) as { id: number; name: string }[]).filter((x) => /\.(jpe?g|png|webp)$/i.test(x.name)).slice(0, 2).map((x) => pickUrl(`file:${x.id}`)),
    // Every update, with its first photo or video: the journey.
    updates: posts.map((x) => ({ at: x.created_at, text: x.body, media: ((x.media ?? []) as MediaItem[])[0] ?? null })),
    proof: proof.map((m) => ({ title: m.title, detail: m.detail ?? "", note: m.review_note ?? "", by: m.vouched_by || m.reviewer_name || "an officer", club: m.community_name, on: m.achieved_on })),
  }, requestTime());
  return <ReelPlayer reel={reel} back={`/projects/${p.id}`} />;
}
