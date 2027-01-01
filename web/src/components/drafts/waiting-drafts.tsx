import { ProposalCard } from "@/components/copilot/proposal-card";
import { dbFeatures } from "@/lib/db-features";
import { getViewer } from "@/lib/supabase/server";
import { draftToProposal, isCardKind } from "@/lib/tool-actions";
import type { ToolDraft } from "@/lib/tool-drafts";
import { ProgressCard } from "@/components/build/progress-card";
import { DraftCard } from "./draft-card";
import { KeptList } from "./kept-list";

// What your AI tools and automations drafted for your record, waiting for your yes (docs/mcp-workflows.md):
// an automation on a merged pull request, or your assistant when you said "later". Nothing here is
// posted until you approve it. Posts and milestones have their own card; every other action (a
// project, a teammate, …) is the same card Torch shows (supabase/tool-actions.sql).
// It lives on Torch's page (BRA-22, docs/product-audit-2026-12.md): it was also its own /drafts page,
// which now redirects here. Nothing shows when nothing is waiting.
export async function WaitingDrafts({ quiet = false }: { /** Say nothing at all when nothing is waiting. */ quiet?: boolean } = {}) {
  const { supabase, user } = await getViewer();
  if (!user || !(await dbFeatures()).mcpWorkflows) return null;
  const { data } = await supabase.from("tool_drafts").select("id, kind, via, source, created_at, payload").eq("status", "waiting").order("created_at", { ascending: false }).limit(30);
  const drafts = (data ?? []) as ToolDraft[];
  if (quiet && !drafts.length) return null;
  // Names for the project and club each draft is about (row-level security: only what you can see).
  const own = drafts.filter((d) => !isCardKind(d.kind));
  const projectIds = [...new Set(own.map((d) => d.payload.project_id).filter((x): x is string => typeof x === "string" && !!x))];
  const clubIds = [...new Set(own.map((d) => d.payload.club_id).filter((x): x is string => typeof x === "string" && !!x))];
  const [{ data: projects }, { data: clubs }] = await Promise.all([
    projectIds.length ? supabase.from("projects").select("id, title, private").in("id", projectIds) : Promise.resolve({ data: [] }),
    clubIds.length ? supabase.from("communities").select("id, name").in("id", clubIds) : Promise.resolve({ data: [] }),
  ]);
  const projectName = new Map(((projects ?? []) as { id: string; title: string }[]).map((p) => [p.id, p.title]));
  const hidden = new Set(((projects ?? []) as { id: string; private: boolean }[]).filter((p) => p.private).map((p) => p.id));
  const clubName = new Map(((clubs ?? []) as { id: string; name: string }[]).map((c) => [c.id, c.name]));
  const items = drafts.map((d) => {
    const card = isCardKind(d.kind) ? draftToProposal(d) : null;
    return {
      id: d.id,
      node: d.kind === "progress" ? <ProgressCard draft={d} showProject isPrivate={!!d.payload.project_id && hidden.has(d.payload.project_id)} /> : card
        ? <ProposalCard p={card} fromTool={{ draftId: d.id, via: d.via, source: d.source }} />
        : <DraftCard draft={d} project={d.payload.project_id ? projectName.get(d.payload.project_id) ?? null : null} club={d.payload.club_id ? clubName.get(d.payload.club_id) ?? null : null} />,
    };
  });
  return (
    <KeptList items={items}>
      <h2 className="mb-1 px-1 text-[max(12px,0.8125rem)] font-medium text-faint">{drafts.length ? `Waiting for your yes · ${drafts.length}` : "Nothing else is waiting"}</h2>
      {drafts.length > 0 && <p className="mb-3 px-1 text-xs text-muted">What your tools drafted for your record. Edit it, then post it, or dismiss it. Nothing goes out until you do.</p>}
    </KeptList>
  );
}
