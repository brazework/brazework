import { Suspense } from "react";
import { Logo } from "@/components/ui";
import { getViewer } from "@/lib/supabase/server";
import { WorkNavLinks } from "./nav-links";

// The engineer's app (Linear BRA-150): one job, a few screens. This week (log it), My record (what's
// signed), Share (private links), Settings; and for a verified company, Search. Everything else Brazework
// has (feed, clubs, events) stays where it was, outside this shell.
export default function WorkLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-backdrop min-h-dvh">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-6 md:flex-row md:gap-10">
        <aside className="md:w-52 md:shrink-0">
          <div className="px-2 pb-6"><Logo /></div>
          <Suspense fallback={<WorkNavLinks company={false} />}>
            <Nav />
          </Suspense>
        </aside>
        <main className="min-w-0 flex-1 pb-16">{children}</main>
      </div>
    </div>
  );
}

async function Nav() {
  const { supabase, user } = await getViewer();
  if (!user) return <WorkNavLinks company={false} />;
  const { data } = await supabase.from("organization_admins").select("org:organizations(type, verification_status)").eq("uid", user.id);
  const company = ((data ?? []) as { org: { type?: string; verification_status?: string } | null }[])
    .some((r) => r.org?.type === "company" && r.org?.verification_status === "verified");
  return <WorkNavLinks company={company} />;
}
