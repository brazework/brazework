import { githubConfig, installationRepos, type Repo } from "@/lib/github-app";
import { linkRepo, unlinkRepo } from "@/lib/github-actions";
import type { SupabaseClient } from "@supabase/supabase-js";
import { GithubMark } from "@/components/brand-logos";
import { ReadyButton } from "@/components/ready-button";
import { RepoForm } from "./repo-form";

// The owner's GitHub repository settings (Linear FIX-92, phase 3): connect, pick a repo, or see
// which one is live. Hidden until the GitHub App's variables are set.
const NOTES: Record<string, string> = {
  denied: "That GitHub installation isn't one your GitHub account can reach. Install it on your own account or ask your org's owner.",
  requested: "Your organization's owner has to approve Brazework on GitHub first. Once they do, connect again.",
  error: "GitHub didn't finish connecting. Try again.",
  expired: "That took a while, so the link expired. Connect again.",
};

export async function GitHubConnect({ supabase, projectId, linked, note }: { supabase: SupabaseClient; projectId: string; linked: { repo_id: number; full_name: string }[]; note?: string }) {
  const c = githubConfig();
  if (!c) return null;
  // A plain link, not next/link: it leaves the site (to GitHub), so there's nothing to prefetch.
  const connect = `/api/github/connect?project=${encodeURIComponent(projectId)}`;
  async function link(_: unknown, form: FormData) { "use server"; return linkRepo(form); }
  async function unlink(_: unknown, form: FormData) { "use server"; return unlinkRepo(form); }
  const message = note && NOTES[note] ? <p role="status" className="mt-2 text-sm text-danger">{NOTES[note]}</p> : null;

  if (linked.length) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        {linked.map((r) => (
          <RepoForm key={r.repo_id} action={unlink} className="inline-flex items-center gap-2">
            <input type="hidden" name="project" value={projectId} /><input type="hidden" name="repo" value={r.repo_id} />
            <span className="inline-flex items-center gap-1"><GithubMark className="size-3.5" /> {r.full_name} is live in this log</span>
            <ReadyButton className="underline underline-offset-4 hover:text-text">Disconnect</ReadyButton>
          </RepoForm>
        ))}
      </div>
    );
  }

  // Installations this member connected (RLS shows only their own), and the repos each can reach.
  const { data: insts } = await supabase.from("github_installations").select("installation_id, account_login").is("suspended_at", null).limit(10);
  const groups: { id: number; login: string; repos: Repo[] }[] = [];
  for (const i of (insts ?? []) as { installation_id: number; account_login: string }[]) {
    try { groups.push({ id: i.installation_id, login: i.account_login, repos: await installationRepos(c, i.installation_id) }); } catch { /* uninstalled on GitHub meanwhile */ }
  }
  const repos = groups.flatMap((g) => g.repos.map((r) => ({ ...r, installation: g.id })));

  return (
    <section aria-label="Connect GitHub" className="rounded-xl border border-line bg-surface p-4">
      <p className="flex items-center gap-2 text-sm font-medium"><GithubMark className="size-4" /> {repos.length ? "Choose a repository" : "Connect a repository"}</p>
      {repos.length ? (
        <ul className="mt-3 flex flex-col gap-1">
          {repos.slice(0, 30).map((r) => (
            <li key={`${r.installation}-${r.id}`}>
              <RepoForm action={link} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-hover">
                <input type="hidden" name="project" value={projectId} /><input type="hidden" name="installation" value={r.installation} /><input type="hidden" name="repo" value={r.id} />
                <span className="min-w-0 truncate text-sm">{r.full_name}{r.private && <span className="ml-1.5 text-xs text-faint">private</span>}</span>
                <ReadyButton className="inline-flex h-8 shrink-0 items-center rounded-lg border border-line px-3 text-xs font-medium transition hover:bg-hover">Connect</ReadyButton>
              </RepoForm>
            </li>
          ))}
        </ul>
      ) : null}
      <a href={connect} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg bg-text px-3.5 py-2 text-sm leading-snug font-medium text-surface transition hover:opacity-90"><GithubMark className="size-4 shrink-0" /> {repos.length ? "Add another account or repo on GitHub" : "Connect GitHub"}</a>
      {message}
    </section>
  );
}
