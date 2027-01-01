import { BadgeCheck, Beaker, CheckCircle2, CircuitBoard, Code2, Cog, FolderGit2, Hammer, LineChart, Wrench } from "lucide-react";
import { Gem } from "@/components/app/gem";
import Link from "next/link";
import { Avatar } from "@/components/ui";
import { timeAgo } from "@/lib/forge";
import { toolInfo } from "@/lib/stack";

export type ExploreProject = {
  id: string; title: string; summary: string; status: "in_progress" | "completed"; year: number | null; tags: string[]; updated_at: string;
  owner_id: string; owner: { first_name: string; last_name: string; field: string } | null; verified: number; updates: number; tools?: string[]; photo?: string | null;
};

// The card's icon: the kind of work its first catalog tool belongs to (software, CAD, lab…).
export function ProjectIcon({ tools = [], className }: { tools?: string[]; className?: string }) {
  switch (tools.map((t) => toolInfo(t).cat).find((c) => c !== "other")) {
    case "software": return <Code2 className={className} />;
    case "hardware": return <CircuitBoard className={className} />;
    case "cad": return <Cog className={className} />;
    case "lab": return <Beaker className={className} />;
    case "data": return <LineChart className={className} />;
    case "fab": return <Wrench className={className} />;
    default: return <FolderGit2 className={className} />;
  }
}

// A project in Explore as one row (Projects redesign, 2026-11-30, a Linear list): what kind of work,
// the title and summary, who built it, what's signed (in the seal's green), where it stands, and when
// it last moved. The whole row opens the project; the builder's name opens their Record.
export function ExploreRow({ p }: { p: ExploreProject }) {
  const name = `${p.owner?.first_name ?? ""} ${p.owner?.last_name ?? ""}`.trim() || "Brazework member";
  const tools = p.tools ?? [];
  return (
    <li className="group relative flex items-center gap-3 px-3.5 py-2.5 transition hover:bg-hover/50">
      <span className="grid size-7 shrink-0 place-items-center rounded-md border border-line text-text-2 transition group-hover:text-text"><ProjectIcon tools={tools} className="size-3.5" /></span>
      <span className="min-w-0 flex-1">
        <Link href={`/projects/${p.id}`} className="block truncate text-[max(13px,0.875rem)] font-medium text-text after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-text">{p.title}</Link>
        <span className="mt-0.5 block truncate text-[max(12px,0.7812rem)] text-muted">
          {p.summary}
          {tools.length > 0 && <span className="font-mono text-[11px] text-faint">{p.summary ? "  ·  " : ""}{tools.slice(0, 3).join(" · ")}{tools.length > 3 ? ` +${tools.length - 3}` : ""}</span>}
        </span>
      </span>
      <span className="hidden w-40 shrink-0 items-center gap-2 text-[max(12px,0.7812rem)] text-text-2 md:flex">
        <Avatar first={p.owner?.first_name ?? ""} last={p.owner?.last_name ?? ""} src={p.photo} size={20} className="text-[8px]" />
        <Link href={`/u/${p.owner_id}`} className="relative z-10 truncate hover:text-text hover:underline">{name}</Link>
      </span>
      <span className={`hidden w-20 shrink-0 items-center gap-1 text-[max(12px,0.7812rem)] sm:inline-flex ${p.verified ? "font-medium text-ok" : "text-faint"}`}>
        {p.verified > 0 ? <><BadgeCheck className="size-3.5" /> {p.verified} signed</> : "Not signed"}
      </span>
      <span className="hidden w-32 shrink-0 items-center gap-1.5 text-[max(12px,0.7812rem)] whitespace-nowrap text-muted lg:inline-flex">
        {p.status === "completed" ? <><CheckCircle2 className="size-3.5 text-ok" /> Completed{p.year ? ` ${p.year}` : ""}</> : <><Gem size="xs"><Hammer /></Gem> Building</>}
      </span>
      <span suppressHydrationWarning className="w-10 shrink-0 text-right text-[max(12px,0.75rem)] text-faint tabular-nums">{timeAgo(p.updated_at)}</span>
    </li>
  );
}
