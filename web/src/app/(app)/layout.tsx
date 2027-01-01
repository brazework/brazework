import { companyHome } from "@/app/(company)/employers/roles/company";
import "@/components/app/ground.css";
import { ThemeChrome } from "@/components/theme-chrome";
import { ReportDialog } from "@/components/report/report-dialog";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { KeepHash, LiveRefresh } from "@/components/app/live-refresh";
import { PlaceTabs } from "@/components/app/place-tabs";
import { PlaceTabsCounted } from "@/components/app/place-tabs-counted";
import { loadBadges } from "@/lib/badges";
import { loadParts } from "@/lib/place-parts";
import type { Badges } from "@/lib/places";
import { QueryProvider } from "@/components/app/query-provider";
import { AskBar } from "@/components/ember/ask-bar";
import { TorchProvider } from "@/components/torch/chat/provider";
import { TourMount } from "@/components/tour/tour-mount";
import { PresenceMount } from "@/components/presence/presence";
import { avatarSrc } from "@/lib/media";
import { getViewer } from "@/lib/supabase/server";
import { CommandPalette } from "@/components/palette/command-palette";
import { LogAnywhere } from "@/components/work/log-anywhere";
import { dbFeatures } from "@/lib/db-features";
import { MobileBar, SIDEBAR_COOKIE, Sidebar, SidebarSkeleton } from "./sidebar";

// The chrome is prerendered; the session read streams in behind Suspense (Cache Components).
// proxy.ts redirects signed-out visitors first; SignedInShell re-checks on the server.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-type app-backdrop min-h-dvh overflow-x-clip">
    <a href="#page" className="sr-only z-[90] rounded-full bg-accent px-5 py-3 text-[0.9375rem] font-medium text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to the page</a>
    <TorchProvider><div className="flex min-h-dvh">
      <Suspense fallback={<SidebarSkeleton />}>
        <SignedInShell />
      </Suspense>
      <main className="app-main min-w-0 flex-1 px-5 pt-[calc(var(--m-top)+0.25rem)] pb-[calc(var(--m-bottom)+1.5rem)] sm:px-6 md:pt-9 md:pb-5 lg:px-8 2xl:px-12">
        <div id="page" tabIndex={-1} className="app-page outline-none">
        {/* The pages inside the place you're in (lib/places.ts), on phones: a wide screen has them in the sidebar. */}
        <div className="place-row mx-auto mb-2 max-w-3xl md:hidden">{/* Two boundaries: the tabs read the path, which on a page with an id in its address isn't known when
            the shell is prerendered, so they wait in the outer one; inside it, the plain tabs show at once
            and the same tabs with their counts take over when the counts arrive. */}
          <Suspense fallback={null}><Suspense fallback={<PlaceTabs />}><PlaceTabsCounted /></Suspense></Suspense></div>
        <QueryProvider>{children}</QueryProvider>
        </div>
        {/* Torch, at the foot of every page (components/ember/ask-bar.tsx): it knows what you're looking at. */}
        <Suspense fallback={null}><AskBar /></Suspense>
      </main>
    </div></TorchProvider>
    </div>
  );
}

async function SignedInShell() {
  const { supabase, user, profile } = await getViewer();
  if (!user) redirect("/login");
  if (!profile?.onboarded) redirect("/onboarding");

  // What's waiting for you, shown as badges across the app (supabase/activity.sql, messages.sql).
  const { clubProfile, media, torchInterviews, torchFlow, projectFiles } = await dbFeatures();
  const torch = torchInterviews && torchFlow;
  const [parts, counts, cl, og] = await Promise.all([
    // Which optional pages (chats, events, cards) have anything in them for you.
    loadParts(),
    // Shared with the place tabs above the page (lib/badges.ts): one set of queries per render.
    loadBadges(),
    // Your clubs, as shortcuts in the sidebar.
    // With their logo (or cover) where they have one.
    supabase.from("community_members").select(`communities!inner(id, name${clubProfile ? ", logo_path" : ""}${media ? ", cover_path" : ""})`).eq("uid", user.id).neq("communities.type", "class").order("joined_at", { ascending: false }).limit(5),
    // The company you run for Brazework (BRA-125): the sidebar has one door to its own menu.
    supabase.from("organization_admins").select("organizations!inner(name, type, verification_status)").eq("uid", user.id).eq("organizations.type", "company").limit(1),
  ]);
  type OrgRef = { name: string; verification_status: string };
  const orgRow = ((og.data ?? []) as unknown as { organizations: OrgRef | OrgRef[] | null }[])[0]?.organizations;
  const org = Array.isArray(orgRow) ? orgRow[0] : orgRow;
  // It opens where the company menu does; on its page otherwise.
  const company = org ? { name: org.name, home: torch && org.verification_status === "verified" ? await companyHome() : "/org" } : null;
  type ClubRef = { id: string; name: string; logo_path?: string | null; cover_path?: string | null };
  const myClubs = ((cl.data ?? []) as unknown as { communities: ClubRef | ClubRef[] | null }[])
    .flatMap((r) => (Array.isArray(r.communities) ? r.communities : r.communities ? [r.communities] : []))
    .map((c) => ({ id: c.id, name: c.name, image: c.logo_path ?? c.cover_path ?? null }));
  const badges: Badges = counts ?? { notifications: 0, messages: 0, invites: 0, signing: 0, asks: 0 };
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed";

  return (
    <>
      {/* Badges stay current as things arrive; row-level security limits these to your own rows. */}
      <LiveRefresh tables={["notifications", "conversations", "connections", "chats"]} delay={800} quietOn={["/feed"]} />
      <KeepHash />
      {/* Online status: who has Brazework open right now. */}
      <PresenceMount userId={user.id} />
      <Sidebar parts={parts} first={profile.first_name} last={profile.last_name} userId={user.id} badges={badges} avatar={avatarSrc(profile)} initialCollapsed={collapsed} clubs={myClubs} company={company} />
      <CommandPalette />
      <LogAnywhere files={projectFiles} torch={torch} />
      <ReportDialog />
      <ConfirmDialog />
      <MobileBar parts={parts} first={profile.first_name} last={profile.last_name} badges={badges} avatar={avatarSrc(profile)} company={company} />
      <ThemeChrome />
      <TourMount />
    </>
  );
}
