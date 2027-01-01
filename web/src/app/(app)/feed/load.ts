import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { dbFeatures } from "@/lib/db-features";
import { DISMISS_PREFIX } from "@/lib/dismiss";
import { firstSessionStep, type FirstSessionMilestone } from "@/lib/first-session";
import { needsLinkedin } from "@/lib/linkedin-gate";
import { SIDE_COOKIE } from "@/lib/signup-path";
import { getViewer } from "@/lib/supabase/server";
import { nextMove } from "@/lib/torch/lead";
import { saidResults } from "@/lib/said-results";
import { torchOpen } from "@/lib/torch/actions";
import { leadFacts } from "./lead-facts";
import { myWork } from "./my-work";

// Where someone's own work stands today and the one next thing for it. Home (page.tsx) shows it; Torch's page
// (../copilot/page.tsx) does it with you. One set of reads for both, once per page.
export const loadDay = cache(async () => {
  const { supabase, user, profile } = await getViewer();
  if (!user || !profile) redirect("/login");
  const { milestones: milestonesOn, verification: verificationOn, torchInterviews, torchFlow } = await dbFeatures();
  const torchOn = torchInterviews && torchFlow;
  const MS = verificationOn ? "id, title, status, project_id, evidence, evidence_items, reviewer_name, community_name" : "id, title, status, project_id, evidence";
  const [jar, { data: myProjects }, { data: clubRows }, { data: newestMs }, { data: standingMs }] = await Promise.all([
    cookies(),
    // For the first-session card: the build it goes on with, and the clubs that could sign.
    supabase.from("projects").select("id, title, private, updated_at").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(20),
    supabase.from("community_members").select("communities(id, name)").eq("uid", user.id).limit(50),
    // For the first-session card (lib/first-session.ts): has anything been asked yet, or is a draft waiting?
    milestonesOn ? supabase.from("milestones").select(MS).eq("owner_id", user.id).order("created_at", { ascending: false }).limit(50) : Promise.resolve({ data: [] }),
    // What's signed or waiting, however old: a long history never hides a signature or an ask still open.
    milestonesOn ? supabase.from("milestones").select(MS).eq("owner_id", user.id).in("status", ["verified", "pending"]).order("created_at", { ascending: false }).limit(200) : Promise.resolve({ data: [] }),
  ]);
  const rows = [...(newestMs ?? []), ...(standingMs ?? [])] as unknown as { id: string }[];
  const myMilestones = rows.filter((m, i) => rows.findIndex((x) => x.id === m.id) === i);
  type ClubRef = { id: string; name: string };
  const clubs = ((clubRows ?? []) as unknown as { communities: ClubRef | ClubRef[] | null }[])
    .flatMap((r) => (Array.isArray(r.communities) ? r.communities : r.communities ? [r.communities] : []))
    .sort((a, b) => a.name.localeCompare(b.name));
  const noProjects = !(myProjects ?? []).length;
  // Someone here only to hire (a verified company, nothing of their own yet) opens on their interviews,
  // unless they've picked "Your own side" in the company's menu (lib/signup-path.ts SIDE_COOKIE).
  if (torchOn && noProjects && !clubs.length && jar.get(SIDE_COOKIE)?.value !== "person") {
    const { data: runs } = await supabase.from("organization_admins").select("organizations!inner(type, verification_status)").eq("uid", user.id).eq("organizations.type", "company").eq("organizations.verification_status", "verified").limit(1);
    if (runs?.length) redirect((await dbFeatures()).matches ? "/employers/torch" : "/employers/roles");
  }
  const student = profile.account_type !== "professional";
  // The newest work decides what Torch asks for (lib/first-session.ts): its first result with proof, then who saw it.
  const projects = (myProjects ?? []) as { id: string; title: string }[];
  const newest = projects[0];
  type MsRow = { id: string; title: string; status: string; project_id: string; evidence: string | null; evidence_items?: unknown[] | null };
  const session = !newest ? { step: "build" as const } : milestonesOn
    ? firstSessionStep({
        projects: [newest],
        milestones: ((myMilestones ?? []) as unknown as MsRow[]).filter((m) => m.project_id === newest.id).map((m): FirstSessionMilestone => ({ id: m.id, title: m.title, status: m.status, project_id: m.project_id, evidence: m.evidence ?? "", items: Array.isArray(m.evidence_items) ? m.evidence_items.length : 0 })),
        // "Skip for now" from before Torch led Home hid the card for good; it still holds for the work it was about.
        dismissed: projects.length === 1 && jar.has(`${DISMISS_PREFIX}first-session`),
      })
    : null;
  const facts = await leadFacts({
    projects, session, field: profile.field ?? null,
    later: { explain: jar.get(`${DISMISS_PREFIX}lead-explain`)?.value, sign: jar.get(`${DISMISS_PREFIX}lead-sign`)?.value },
  });
  const move = nextMove(facts);
  // A working account adds its LinkedIn link before asking a person to sign (Linear FIX-214).
  const askLinkedin = !student && move.step === "sign" && (await needsLinkedin(supabase));
  const work = await myWork((myProjects ?? []) as { id: string; title: string; private: boolean; updated_at: string }[], facts.mine, (myMilestones ?? []) as unknown as { project_id: string; status: string }[]);
  // What they already told Torch about it, so the result to sign starts from their own words.
  let told: string[] = [];
  if (move.step === "sign") {
    const p = move.session.project, card = facts.mine.find((x) => x.done && x.title.trim().toLowerCase() === p.title.trim().toLowerCase());
    const [{ data: about }, talk] = await Promise.all([supabase.from("projects").select("summary").eq("id", p.id).maybeSingle(), card ? torchOpen({ id: card.id }).catch(() => null) : null]);
    told = saidResults([...(talk?.turns ?? []).filter((t) => t.speaker === "person").map((t) => t.body), (about as { summary?: string } | null)?.summary ?? ""]);
  }
  return { told, profile, student, clubs, noProjects, session, facts, move, askLinkedin, work, milestones: (myMilestones ?? []) as unknown as (MsRow & { reviewer_name?: string | null; community_name?: string | null })[] };
});
