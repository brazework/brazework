import { MAX_COMMITS, type GhCommit, type GhFile, type RepoReading } from "./work-check-torch";

// Reads a public GitHub project for a work check (Linear BRA-132), without signing in: only what anyone
// on the web can see. Server only. GITHUB_API_URL points the e2e tests at a stand-in GitHub, as it does
// for the GitHub App (lib/github-app.ts); production uses GitHub's. A reading is kept for 20 minutes per
// project, so picking a project and then sending it reads GitHub once (unsigned reads have a small
// hourly allowance per server).

const api = () => process.env.GITHUB_API_URL || "https://api.github.com";
const TTL_MS = 20 * 60_000;
const kept = new Map<string, { at: number; value: unknown }>();

export class GitHubError extends Error {}

async function gh<T>(path: string, accept = "application/vnd.github+json"): Promise<{ status: number; body: T | null; text: string }> {
  const res = await fetch(`${api()}${path}`, {
    headers: { Accept: accept, "User-Agent": "Brazework-work-check", "X-GitHub-Api-Version": "2022-11-28" },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res) throw new GitHubError("GitHub didn't answer. Try again in a minute.");
  if (res.status === 403 || res.status === 429) throw new GitHubError("GitHub is busy right now. Try again in a few minutes.");
  const text = res.status === 204 ? "" : await res.text();
  if (accept.includes("raw")) return { status: res.status, body: null, text };
  let body: T | null = null;
  try { body = text ? (JSON.parse(text) as T) : null; } catch { body = null; }
  return { status: res.status, body, text };
}

async function remember<T>(key: string, read: () => Promise<T>): Promise<T> {
  const hit = kept.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;
  const value = await read();
  kept.set(key, { at: Date.now(), value });
  if (kept.size > 200) kept.delete(kept.keys().next().value as string);
  return value;
}

export type PublicRepo = { name: string; fullName: string; url: string; description: string; language: string; fork: boolean; pushedAt: string };

/** A GitHub account's own public projects, most recently pushed first. */
export function publicRepos(login: string): Promise<PublicRepo[]> {
  return remember(`repos:${login.toLowerCase()}`, async () => {
    const { status, body } = await gh<{ name: string; full_name: string; html_url: string; description: string | null; language: string | null; fork: boolean; archived: boolean; pushed_at: string }[]>(
      `/users/${encodeURIComponent(login)}/repos?type=owner&sort=pushed&per_page=30`,
    );
    if (status === 404) throw new GitHubError("There's no GitHub account with that username.");
    if (status !== 200 || !Array.isArray(body)) throw new GitHubError("Couldn't list that account's projects. Try again, or paste a link instead.");
    return body
      .filter((r) => !r.archived)
      .map((r) => ({ name: r.name, fullName: r.full_name, url: r.html_url, description: r.description ?? "", language: r.language ?? "", fork: r.fork, pushedAt: r.pushed_at }))
      .slice(0, 12);
  });
}

/** What Torch reads in a public project: its README, its file list and its commits (up to MAX_COMMITS). */
export function readRepo(owner: string, repo: string): Promise<RepoReading> {
  return remember(`repo:${owner.toLowerCase()}/${repo.toLowerCase()}`, async () => {
    const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const info = await gh<{ name: string; full_name: string; html_url: string; description: string | null; default_branch: string; private: boolean }>(base);
    if (info.status === 404 || info.body?.private) throw new GitHubError("That project isn't public on GitHub, or the link is wrong.");
    if (info.status !== 200 || !info.body) throw new GitHubError("Couldn't read that project. Try again in a minute.");
    const r = info.body;
    const commits: GhCommit[] = [];
    let capped = false;
    for (let page = 1; page <= MAX_COMMITS / 100; page++) {
      const c = await gh<{ sha: string; author: { login?: string } | null; commit: { message: string; author: { date: string } | null } }[]>(`${base}/commits?per_page=100&page=${page}`);
      // 409: an empty repository has no commits.
      if (c.status === 409) break;
      if (c.status !== 200 || !Array.isArray(c.body)) throw new GitHubError("Couldn't read that project's commits. Try again in a minute.");
      commits.push(...c.body.map((x) => ({ sha: x.sha, login: x.author?.login ?? null, date: x.commit.author?.date ?? "", message: x.commit.message ?? "" })));
      if (c.body.length < 100) break;
      if (page === MAX_COMMITS / 100) capped = true;
    }
    const [readme, tree] = await Promise.all([
      gh<never>(`${base}/readme`, "application/vnd.github.raw+json").catch(() => ({ status: 0, text: "" })),
      gh<{ tree?: { path: string; type: string; size?: number }[] }>(`${base}/git/trees/${encodeURIComponent(r.default_branch)}?recursive=1`).catch(() => ({ status: 0, body: null })),
    ]);
    const files: GhFile[] = (tree.status === 200 && Array.isArray(tree.body?.tree) ? tree.body.tree : [])
      .filter((f) => f.type === "blob")
      .slice(0, 3000)
      .map((f) => ({ path: f.path, size: f.size ?? 0 }));
    return {
      owner, name: r.name, fullName: r.full_name, url: `https://github.com/${r.full_name}`, description: r.description ?? "",
      readme: readme.status === 200 ? readme.text.slice(0, 20_000) : "", files, commits, capped,
    };
  });
}

/** A few of the project's files, for Torch to read the answers against. Missing ones are left out. */
export async function readFiles(owner: string, repo: string, paths: string[]): Promise<{ path: string; text: string }[]> {
  const out = await Promise.all(paths.slice(0, 3).map(async (path) => {
    const res = await gh<never>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${path.split("/").map(encodeURIComponent).join("/")}`, "application/vnd.github.raw+json").catch(() => null);
    return res?.status === 200 ? { path, text: res.text.slice(0, 12_000) } : null;
  }));
  return out.filter((x): x is { path: string; text: string } => x !== null);
}
