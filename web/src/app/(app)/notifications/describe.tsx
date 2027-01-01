import { AtSign, BadgeCheck, Building2, GraduationCap, Heart, MessageSquare, Sparkles, UserPlus, Users } from "lucide-react";

// What each notification says and where it leads: the Notifications page and Home ("What changed") read the same words.

export type N = {
  id: number; actor_id: string | null; actor_first: string; actor_last: string;
  kind: "challenge_shipped" | "torch_found" | "match_offered" | "intro_times" | "intro_set" | "intro_nudge" | "match_asked" | "match_yes" | "intro_answered" | "like" | "comment" | "follow" | "connect_request" | "connect_accepted" | "community_request" | "community_approved" | "milestone_request" | "milestone_verified" | "milestone_declined" | "mention" | "company_view" | "proof_shared" | "school_club_waiting" | "school_club_decided" | "sponsor_message" | "plan_signed" | "plan_declined" | "proof_sent" | "proof_answered" | "record_asked";
  post_id: string | null; community_id: string | null; milestone_id?: string | null; project_id?: string | null; role_id?: string | null; community_name: string; snippet: string; read: boolean; created_at: string;
};

// Several likes on one post, or several new followers, read as one line (group() in the vanilla view).
export function group(list: N[]) {
  const out: { key: string; items: N[] }[] = [];
  const byKey = new Map<string, { key: string; items: N[] }>();
  for (const n of list) {
    const key = n.kind === "like" ? `like:${n.post_id}` : n.kind === "follow" ? "follow" : null;
    const existing = key ? byKey.get(key) : undefined;
    if (existing) { existing.items.push(n); continue; }
    const g = { key: key ?? `n${n.id}`, items: [n] };
    if (key) byKey.set(key, g);
    out.push(g);
  }
  return out;
}

export function describe(items: N[]) {
  const n = items[0];
  const rest = items.length - 1;
  const who = <strong className="font-medium text-text">{`${n.actor_first} ${n.actor_last}`.trim() || "Someone"}</strong>;
  const lead = rest ? <>{who} and {rest} {rest === 1 ? "other" : "others"}</> : who;
  const where = n.community_name ? <> in <strong className="font-medium text-text">{n.community_name}</strong></> : null;
  switch (n.kind) {
    case "like": return { icon: Heart, href: `/post/${n.post_id}`, text: <>{lead} liked your post{where}</>, quote: n.snippet };
    case "mention": return { icon: AtSign, href: `/post/${n.post_id}`, text: <>{who} mentioned you in a post{where}</>, quote: n.snippet, cta: "Reply" };
    case "comment": return { icon: MessageSquare, href: `/post/${n.post_id}`, text: <>{who} commented on your post{where}</>, quote: n.snippet };
    case "follow": return { icon: UserPlus, href: rest ? "/network?tab=followers" : `/u/${n.actor_id}`, text: <>{lead} started following you</> };
    case "connect_request": return { icon: Users, href: "/network?tab=invitations", text: <>{who} wants to connect</>, cta: "Respond" };
    case "connect_accepted": return { icon: Users, href: `/u/${n.actor_id}`, text: <>{who} accepted your connection request</> };
    case "community_request": return { icon: Users, href: `/c/${n.community_id}/manage`, text: <>{who} asked to join <strong className="font-medium text-text">{n.community_name}</strong></>, cta: "Review" };
    case "milestone_request": return { icon: BadgeCheck, href: `/c/${n.community_id}/manage?tab=verify`, text: <>{who} asked <strong className="font-medium text-text">{n.community_name}</strong> to verify a milestone</>, quote: n.snippet, cta: "Review" };
    // A person who saw the work signed it by email (supabase/vouches.sql answer_vouch): no club, and the
    // signer's name (or "Someone at <domain>" on a decline) is in actor_first. Before, these read
    // " verified your milestone" with a blank where the club's name goes.
    case "milestone_verified": return n.community_name
      ? { icon: BadgeCheck, href: "/profile#projects", text: <><strong className="font-medium text-text">{n.community_name}</strong> verified your milestone</>, quote: n.snippet }
      : { icon: BadgeCheck, href: "/profile#projects", text: <>{who} signed your result. It&apos;s on your record with their name</>, quote: n.snippet, cta: "See it and share" };
    case "milestone_declined": return n.community_name
      ? { icon: BadgeCheck, href: "/profile#projects", text: <><strong className="font-medium text-text">{n.community_name}</strong> didn&apos;t verify your milestone. See why</>, quote: n.snippet }
      : { icon: BadgeCheck, href: "/profile#projects", text: <>{who} couldn&apos;t sign this one. Ask someone else who saw it</>, quote: n.snippet, cta: "Ask someone" };
    // A capstone sponsor wrote to the team (capstone-sponsors.sql, BRA-32): the sponsor's name in
    // actor_first, the company in community_name. The team and the class's faculty get it.
    case "sponsor_message": return { icon: Building2, href: n.project_id ? `/projects/${n.project_id}#sponsor` : "/notifications", text: <>{who} from <strong className="font-medium text-text">{n.community_name || "your sponsor"}</strong> wrote to the team</>, quote: n.snippet, cta: "Read and reply" };
    // A class project's professor answered the team's plan by link (class-signoffs.sql, BRA-9): their name
    // in actor_first ("Your professor" on a decline), the class in community_name.
    case "plan_signed": return { icon: GraduationCap, href: n.project_id ? `/projects/${n.project_id}#class-signoffs` : "/notifications", text: <>{who} signed your team&apos;s plan{where}</>, quote: n.snippet, cta: "See it" };
    case "plan_declined": return { icon: GraduationCap, href: n.project_id ? `/projects/${n.project_id}#class-signoffs` : "/notifications", text: <>{who} didn&apos;t sign your team&apos;s plan{where}. Talk it over, then ask again</>, quote: n.snippet };
    case "community_approved": return { icon: Users, href: `/c/${n.community_id}`, text: <>You&apos;re in: your request to join <strong className="font-medium text-text">{n.community_name}</strong> was approved</> };
    // A verified company looked at your profile (who-looked.sql): named by company, never by person.
    case "company_view": return { icon: Building2, href: "/dashboard", text: <><strong className="font-medium text-text">{n.community_name}</strong> looked at your profile</>, cta: "See who looked" };
    // Someone shared a result you signed as a public card (witness-invites.sql, FIX-129).
    case "proof_shared": return { icon: BadgeCheck, href: n.milestone_id ? `/p/${n.milestone_id}` : "/notifications", text: <>{who} shared a result you signed</>, quote: n.snippet, cta: "See the card" };
    // Opportunities (opportunities.sql): proof that arrived for your company's role, a company that wants to
    // talk, and a question your record couldn't answer (never who asked).
    case "proof_sent": return { icon: BadgeCheck, href: `/employers/roles/${n.role_id}`, text: <>{lead} sent you signed work for <strong className="font-medium text-text">{n.community_name}</strong></>, cta: "Read it" };
    case "proof_answered": return { icon: Building2, href: "/opportunities", text: <><strong className="font-medium text-text">{n.community_name}</strong> read your proof and wants to talk</>, quote: n.snippet, cta: "See it" };
    // Someone who opened the proof you sent a company (career.sql) wants to talk.
    case "match_asked": return { icon: Building2, href: "/opportunities#asked", text: <><strong className="font-medium text-text">{n.community_name}</strong> read your signed work and wants to talk</>, quote: n.snippet, cta: "Decide" };
    // Torch's introductions (torch-introductions.sql). The person sees a company's name; the company sees what it's working on.
    case "match_offered": return { icon: MessageSquare, href: "/employers/matches#intros", text: <>{who} would like to talk about <strong className="font-medium text-text">{n.community_name}</strong></>, cta: "Decide" };
    case "intro_times": return { icon: MessageSquare, href: "/messages", text: <>Times to talk with <strong className="font-medium text-text">{n.community_name}</strong></>, cta: "Pick one" };
    case "intro_set": return { icon: MessageSquare, href: "/messages", text: <>Your talk is set: <strong className="font-medium text-text">{n.community_name}</strong></>, cta: "Get ready" };
    case "challenge_shipped": return { icon: BadgeCheck, href: `/challenges/${n.community_name}`, text: <><strong className="font-medium text-text">{`${n.actor_first ?? ""} ${n.actor_last ?? ""}`.trim() || "A builder"}</strong> solved your problem and wants you to look</>, quote: n.snippet, cta: "See it work" };
    case "torch_found": return { icon: Sparkles, href: "/copilot", text: <>{n.community_name || "A company"} is looking for work like <b className="font-medium text-text">{n.snippet}</b>. Torch put it with your drafts.</> };
    case "intro_nudge": return { icon: MessageSquare, href: n.snippet === "answer" ? "/opportunities#asked" : "/messages", text: n.snippet === "after" ? <>How did it go with <strong className="font-medium text-text">{n.community_name}</strong>?</> : n.snippet === "times" ? <><strong className="font-medium text-text">{n.community_name}</strong> is waiting for you to pick a time</> : <><strong className="font-medium text-text">{n.community_name}</strong> is still waiting for your answer</>, cta: n.snippet === "after" ? "Say how" : "Answer" };
    case "match_yes": if (!n.actor_first) return { icon: MessageSquare, href: "/messages", text: <><strong className="font-medium text-text">{n.community_name}</strong> said yes to talking with you</>, quote: n.snippet, cta: "Open the chat" };
      return { icon: MessageSquare, href: "/employers/matches", text: <><strong className="font-medium text-text">{`${n.actor_first ?? ""} ${n.actor_last ?? ""}`.trim() || "Someone"}</strong> said yes to talking about {n.community_name}</>, cta: "See the match" };
    case "intro_answered": return { icon: MessageSquare, href: "/opportunities#show", text: <>{n.snippet || "Someone"} at <strong className="font-medium text-text">{n.community_name}</strong> opened your work and wants to talk</>, cta: "Read it" };
    case "record_asked": return { icon: MessageSquare, href: "/profile#brain", text: <>Someone asked your record something it couldn&apos;t answer yet</>, quote: n.snippet, cta: "Get it verified" };
    // A kind this page no longer shows (Brazework Courses' class_announcement, assignment_posted and
    // grade_released, cut in BRA-12) stays in the table until it ages out; skip it instead of failing.
    default: return null;
  }
}

