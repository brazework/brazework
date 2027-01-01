import { cache } from "react";
import { EVENT_COLS, EVENT_COLS_BASE, EVENT_WITH_HOST, EVENT_WITH_HOST_BASE } from "@/lib/events";
import { createClient } from "@/lib/supabase/server";

// Matching people with companies, and charging for a hire, stay off in production until INTRODUCTIONS=1, which is the
// founders' call (2027-01-01). The hiring rules they follow are held in supabase/hiring-loop.sql. Locally and in tests it's on.
export const introductionsOn = () => process.env.NODE_ENV !== "production" || process.env.INTRODUCTIONS === "1";

// Which optional database updates this Supabase project has had: supabase/club-events.sql,
// supabase/media.sql, supabase/invites.sql, supabase/copilot.sql, supabase/milestones.sql, supabase/group-chats.sql, supabase/project-stack.sql, supabase/club-profile.sql, supabase/mentions.sql, supabase/copilot-chats.sql, supabase/profile-extras.sql, supabase/mcp.sql and supabase/chat-extras.sql. The app runs on the same database before and after each one is applied, so
// pages ask for the new columns only when they exist, instead of failing. Probed once per request.
// 42703/PGRST204: no such column; 42P01/PGRST205: no such table; PGRST200: no such relationship;
// 42883/PGRST202: no such function.
const missing = (e: { code?: string } | null) => ["42703", "42P01", "42883", "PGRST200", "PGRST202", "PGRST204", "PGRST205"].includes(e?.code ?? "");

// Remembered across requests too: a feature that exists stays on (SQL files only add things), and a
// missing one is asked about again after a minute, so applying a file turns it on without a deploy or a restart.
type Features = Awaited<ReturnType<typeof probe>>;
let known: { at: number; f: Features } | null = null;
const RECHECK_MS = 60_000;
// Time since this server started, not the date: it only measures the minute, and reading the date here made Next.js
// stop a page it was preparing ahead of a visit (seen on /copilot, 2027-01-01).
const tick = () => performance.now();

export const dbFeatures = cache(async (): Promise<Features> => {
  const allOn = known && Object.values(known.f).every(Boolean);
  if (known && (allOn || tick() - known.at < RECHECK_MS)) return known.f;
  const f = await probe();
  // Never forget a feature we've seen (a failed probe mid-outage shouldn't switch it off).
  const merged = known ? (Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v || known!.f[k as keyof Features]])) as Features) : f;
  known = { at: tick(), f: merged };
  return merged;
});

async function probe() {
  const supabase = await createClient();
  const [ev, po, inv, cop, ms, gc, st, cp, mn, cc, px, mcp, cx, pp, vf, ho, chl, spc, gy, clm, vc, wl, pf, puf, chp, prv, fpg, mcw, mcm, wlk, ghb, vch, gol, cth, pax, stg, bkd, pcd, mwf, wtc, mny, moa, tac, dtr, rdp, mop, act, apb, lkr, emm, fdm, psf, gcc, clp, pgr, tal, csp, fsf, vli, pvs, evs, uss, wck, tiv, tif, tbr, tkp, opp, car, lnp, pfl, mtc, twk, itr, wcd, tck, bws, hlp] = await Promise.all([
    supabase.from("events").select("community_id").limit(1),
    supabase.from("posts").select("media").limit(1),
    supabase.from("community_invites").select("code").limit(1),
    supabase.rpc("copilot_ready"),
    supabase.from("milestones").select("id").limit(1),
    supabase.from("chats").select("id").limit(1),
    supabase.from("projects").select("tools").limit(1),
    supabase.from("communities").select("logo_path").limit(1),
    supabase.from("posts").select("mentions").limit(1),
    supabase.from("copilot_chats").select("id").limit(1),
    supabase.from("profiles").select("open_to").limit(1),
    supabase.from("api_tokens").select("id").limit(1),
    supabase.from("message_reactions").select("emoji").limit(1),
    supabase.rpc("project_posts_ready"),
    supabase.from("verification_events").select("id").limit(1),
    supabase.from("club_handoffs").select("id").limit(1),
    supabase.rpc("challenges_ready"),
    supabase.from("project_details").select("specs").limit(1),
    supabase.from("profiles").select("grad_year").limit(1),
    supabase.from("club_claims").select("id").limit(1),
    supabase.rpc("video_captions_ready"),
    supabase.rpc("weekly_loop_ready"),
    supabase.rpc("project_files_ready"),
    supabase.rpc("project_update_files_ready"),
    supabase.rpc("chapters_ready"),
    supabase.rpc("pro_verification_ready"),
    supabase.rpc("feed_pages_ready"),
    supabase.rpc("mcp_writes_ready"),
    supabase.rpc("mcp_milestones_ready"),
    supabase.rpc("who_looked_ready"),
    supabase.rpc("github_ready"),
    supabase.rpc("vouches_ready"),
    supabase.rpc("goals_ready"),
    supabase.rpc("comment_threads_ready"),
    supabase.rpc("project_access_ready"),
    supabase.rpc("study_groups_ready"),
    supabase.rpc("backed_ready"),
    supabase.rpc("proof_cards_ready"),
    supabase.rpc("mcp_workflows_ready"),
    supabase.rpc("waiting_cards_ready"),
    supabase.rpc("money_ready"),
    supabase.rpc("mcp_oauth_ready"),
    supabase.rpc("tool_actions_ready"),
    supabase.rpc("daily_triage_ready"),
    supabase.rpc("redacted_proof_ready"),
    supabase.rpc("mcp_oauth_post_ready"),
    supabase.rpc("account_type_ready"),
    supabase.rpc("approved_by_ready"),
    supabase.rpc("linkedin_required_ready"),
    supabase.rpc("ember_memory_ready"),
    supabase.rpc("founding_members_ready"),
    supabase.rpc("post_files_ready"),
    supabase.rpc("group_chat_controls_ready"),
    supabase.rpc("club_projects_ready"),
    supabase.rpc("proof_graph_ready"),
    supabase.rpc("talent_alerts_ready"),
    supabase.rpc("capstone_sponsors_ready"),
    supabase.rpc("first_session_funnel_ready"),
    supabase.rpc("vouch_links_ready"),
    supabase.rpc("my_profile_view_sharing"),
    supabase.rpc("evidence_scoped_ready"),
    supabase.rpc("unsigned_shown_ready"),
    // work-checks.sql (step 126, BRA-131): companies send work checks (BRA-133).
    supabase.rpc("work_checks_ready"),
    supabase.rpc("torch_interviews_ready"),
    supabase.rpc("torch_interviews_flow_ready"),
    supabase.rpc("torch_brief_ready"),
    supabase.rpc("torch_keep_ready"),
    supabase.rpc("opportunities_ready"),
    // career.sql (step 133): Torch's weekly plan and introductions.
    supabase.rpc("career_ready"),
    // lineup.sql (step 134): openings lined up to go for together.
    supabase.rpc("lineup_ready"),
    // portfolio.sql (step 135): your own arrangement of your profile, and its public address.
    supabase.rpc("portfolio_ready"),
    // matches.sql (step 136): a company says what it's working on, and people who asked to be found.
    supabase.rpc("matches_ready"),
    // torch-work.sql (step 137): what Torch gets done on its own after an upload.
    supabase.rpc("torch_work_ready"),
    // torch-introductions.sql (step 138): Torch introduces a person and a company once both say yes.
    supabase.rpc("intros_ready"),
    // work-cards.sql (step 140): one piece of work on a card its owner can send to anybody.
    supabase.rpc("work_cards_ready"),
    // torch-checks.sql (step 146): Torch checks the work against its evidence before anyone signs.
    supabase.rpc("torch_checks_ready"),
    // build-workspace.sql (step 147): each build remembers its plan and next step, and its log gathers itself.
    supabase.rpc("build_workspace_ready"),
    // hiring-loop.sql (step 148): a hire both sides confirm, and a company signing work built on its own problem.
    supabase.rpc("hiring_loop_ready"),
  ]);
  return { clubEvents: !missing(ev.error), media: !missing(po.error), invites: !missing(inv.error), copilot: !missing(cop.error), milestones: !missing(ms.error), groupChats: !missing(gc.error), projectTools: !missing(st.error), clubProfile: !missing(cp.error), mentions: !missing(mn.error), copilotChats: !missing(cc.error), profileExtras: !missing(px.error), mcp: !missing(mcp.error), chatExtras: !missing(cx.error), projectPosts: !missing(pp.error), verification: !missing(vf.error), handoff: !missing(ho.error), challenges: !missing(chl.error), projectSpecs: !missing(spc.error), gradYear: !missing(gy.error), clubClaims: !missing(clm.error), videoCaptions: !missing(vc.error), weeklyLoop: !missing(wl.error), projectFiles: !missing(pf.error), updateFiles: !missing(puf.error), chapters: !missing(chp.error), proVerification: !missing(prv.error), feedPages: !missing(fpg.error), mcpWrites: !missing(mcw.error), mcpMilestones: !missing(mcm.error), whoLooked: !missing(wlk.error), github: !missing(ghb.error), vouches: !missing(vch.error), goals: !missing(gol.error), commentThreads: !missing(cth.error), projectAccess: !missing(pax.error), studyGroups: !missing(stg.error), backed: !missing(bkd.error), proofCards: !missing(pcd.error), mcpWorkflows: !missing(mwf.error), waitingCards: !missing(wtc.error), money: !missing(mny.error), mcpOauth: !missing(moa.error), toolActions: !missing(tac.error), dailyTriage: !missing(dtr.error), redactedProof: !missing(rdp.error), mcpOauthPost: !missing(mop.error), accountType: !missing(act.error), approvedBy: !missing(apb.error), linkedinRequired: !missing(lkr.error), emberMemory: !missing(emm.error), foundingMembers: !missing(fdm.error), postFiles: !missing(psf.error), groupChatControls: gcc.data === true, clubProjects: !missing(clp.error), proofGraph: !missing(pgr.error), talentAlerts: !missing(tal.error), capstoneSponsors: !missing(csp.error), firstSessionFunnel: !missing(fsf.error), vouchLinks: !missing(vli.error), profileViewSharing: !pvs.error, evidenceScoped: !missing(evs.error), unsignedShown: !missing(uss.error), workChecks: !missing(wck.error), torchInterviews: !missing(tiv.error), torchFlow: !missing(tif.error), torchBrief: !missing(tbr.error), torchKeep: !missing(tkp.error), opportunities: !missing(opp.error), career: !missing(car.error), lineup: !missing(lnp.error), portfolio: !missing(pfl.error), matches: introductionsOn() && !missing(mtc.error), torchWork: !missing(twk.error), intros: introductionsOn() && !missing(itr.error), workCards: !missing(wcd.error), torchChecks: !missing(tck.error), buildWorkspace: !missing(bws.error), hiringLoop: introductionsOn() && !missing(hlp.error) };
}

export async function eventCols(): Promise<string> {
  return (await dbFeatures()).clubEvents ? EVENT_COLS : EVENT_COLS_BASE;
}

export async function eventWithHost(): Promise<string> {
  return (await dbFeatures()).clubEvents ? EVENT_WITH_HOST : EVENT_WITH_HOST_BASE;
}

// Posts: every column ("*" includes media once media.sql has run), plus the author's photo then.
export async function postSelect(): Promise<string> {
  const f = await dbFeatures();
  const base = f.media ? "*, author:profiles!posts_author_id_fkey(avatar_path)" : "*";
  // What's attached, so every card can show it (FIX-259): a project update's files (project_files, tied
  // by post_id once project-update-files.sql has run) and any other post's (post-files.sql).
  const cols = "id, kind, name, size, url, added_by, created_at, post_id";
  const withUpdate = f.updateFiles ? `${base}, project_files(${cols})` : base;
  return f.postFiles ? `${withUpdate}, post_files(${cols})` : withUpdate;
}

// Milestone columns for timelines: with the verification badge details once verification.sql has run.
export async function milestoneCols(): Promise<string> {
  const base = "id, project_id, community_id, community_name, title, detail, evidence, achieved_on, status, reviewer_name, review_note";
  const f = await dbFeatures();
  // evidence_items: links added beyond the first, some after it was signed (milestone-late-evidence.sql).
  const cols = f.verification ? `${base}, private, revoked_reason, reviewer_role, reviewed_at, escalated, evidence_items` : base;
  const withVouch = f.vouches ? `${cols}, vouched_by` : cols;
  // backed.sql: what GitHub backs (lib/backing.ts).
  // approved-by.sql: who approved the pull request on GitHub.
  const withBacking = f.backed ? `${withVouch}, milestone_backings(kind, repo_full_name, ref, url, checked_at${f.approvedBy ? ", approvals, approvers" : ""})` : withVouch;
  // proof-cards.sql: whether the member shares it as a public link (/p/<id>).
  const withShare = f.proofCards ? `${withBacking}, shared_at` : withBacking;
  // redacted-proof.sql: the line a private milestone shows other members (only the owner reads it here).
  const withLine = f.redactedProof ? `${withShare}, public_line` : withShare;
  // unsigned-shown.sql (BRA-112): who logged it, and whether an unsigned one shows on their profile.
  const withOwner = f.unsignedShown ? `${withLine}, owner_id, show_unsigned` : withLine;
  // torch-checks.sql: what Torch saw in the evidence (lib/torch-check-words.ts).
  return f.torchChecks ? `${withOwner}, torch_checks(state, found, checked_at)` : withOwner;
}
