import { ProposalCard } from "@/components/copilot/proposal-card";
import { dbFeatures } from "@/lib/db-features";
import { getViewer } from "@/lib/supabase/server";
import { draftToProposal, isCardKind } from "@/lib/tool-actions";
import type { ToolDraft } from "@/lib/tool-drafts";
import { DraftCard } from "./draft-card";

// What your AI tools and automations drafted for your record, waiting for your yes (docs/mcp-workflows.md):
// an automation on a merged pull request, or your assistant when you said "later". Nothing here is
// posted until you approve it. Posts and milestones have their own card; every other action (a
// project, a teammate, …) is the same card Torch shows (supabase/tool-actions.sql).
// It lives on Torch's page (BRA-22, docs/product-audit-2026-12.md): it was also its own /drafts page,
// which now redirects here. Nothing shows when nothing is waiting.
export async function WaitingDrafts() {
  const { supabase, user } = await getViewer();
  if (!user || !(await dbFeatures()).mcpWorkflows) return null;
  const { data } = await supabase.from("tool_drafts").select("id, kind, via, source, created_at, payload").eq("status", "waiting").order("created_at", { ascending: false }).limit(30);
  const drafts = (data ?? []) as ToolDraft[];
  if (!drafts.length) return null;
  // Names for the project and club each draft is about (row-level security: only what you can see).
  const own = drafts.filter((d) => !isCardKind(d.kind));
  const projectIds = [...new Set(own.map((d) => d.payload.project_id).filter((x): x is string => typeof x === "string" && !!x))];
  const clubIds = [...new Set(own.map((d) => d.payload.club_id).filter((x): x is string => typeof x === "string" && !!x))];
  const [{ data: projects }, { data: clubs }] = await Promise.all([
    projectIds.length ? supabase.from("projects").select("id, title").in("id", projectIds) : Promise.resolve({ data: [] }),
    clubIds.length ? supabase.from("communities").select("id, name").in("id", clubIds) : Promise.resolve({ data: [] }),
  ]);
  const projectName = new Map(((projects ?? []) as { id: string; title: string }[]).map((p) => [p.id, p.title]));
  const clubName = new Map(((clubs ?? []) as { id: string; name: string }[]).map((c) => [c.id, c.name]));
  return (
    <section id="drafts" aria-label="Waiting drafts" className="mt-6 scroll-mt-24 text-left">
      <h2 className="mb-1 px-1 text-[13px] font-medium text-faint">Waiting for your yes · {drafts.length}</h2>
      <p className="mb-3 px-1 text-xs text-muted">What your tools drafted for your record. Edit it, then post it, or dismiss it. Nothing goes out until you do.</p>
      <ul className="space-y-4">
        {drafts.map((d) => {
          const card = isCardKind(d.kind) ? draftToProposal(d) : null;
          return (
            <li key={d.id}>
              {card
                ? <ProposalCard p={card} fromTool={{ draftId: d.id, via: d.via, source: d.source }} />
                : <DraftCard draft={d} project={d.payload.project_id ? projectName.get(d.payload.project_id) ?? null : null} club={d.payload.club_id ? clubName.get(d.payload.club_id) ?? null : null} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
