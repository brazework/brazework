import { NextResponse } from "next/server";
import { githubRepo } from "@/lib/project-file-types";

// A public GitHub repository, as a card (Josh, 2026-12-31: Home shows software the way it shows photos): what it is, its
// language, stars, when it was last pushed, and the first lines of its README. Public API, no token, cached an hour, so a
// page of cards never costs more than one read per repository per hour. A private or missing repository gives {}: the
// card then falls back to a plain link, and nothing is invented.
// Kept for an hour in this server's memory (route segment caching is off with cacheComponents).
const kept = new Map<string, { at: number; body: Record<string, unknown> }>();

const GH = process.env.GITHUB_API_URL || "https://api.github.com";
const words = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/^#.*$/gm, "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[`*_>]/g, "").replace(/\s+/g, " ").trim();

export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url") ?? "";
  const repo = githubRepo(url);
  if (!repo) return NextResponse.json({}, { status: 400 });
  const head = { accept: "application/vnd.github+json", "user-agent": "brazework-card" };
  const had = kept.get(repo);
  if (had && Date.now() - had.at < 3600_000) return NextResponse.json(had.body);
  try {
    const r = await fetch(`${GH}/repos/${repo}`, { headers: head, cache: "no-store" });
    if (!r.ok) return NextResponse.json({});
    const d = (await r.json()) as { full_name: string; description: string | null; language: string | null; stargazers_count: number; pushed_at: string; topics?: string[]; license?: { spdx_id?: string } | null; archived?: boolean };
    const rd = await fetch(`${GH}/repos/${repo}/readme`, { headers: { ...head, accept: "application/vnd.github.raw+json" }, cache: "no-store" }).catch(() => null);
    const readme = rd?.ok ? words((await rd.text()).slice(0, 4000)).slice(0, 320) : "";
    const body = { name: d.full_name, what: d.description ?? "", language: d.language ?? "", stars: d.stargazers_count, pushed: d.pushed_at, topics: (d.topics ?? []).slice(0, 5), license: d.license?.spdx_id && d.license.spdx_id !== "NOASSERTION" ? d.license.spdx_id : "", archived: !!d.archived, readme };
    kept.set(repo, { at: Date.now(), body });
    return NextResponse.json(body);
  } catch { return NextResponse.json({}); }
}
