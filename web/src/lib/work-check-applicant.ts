"use server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { claudeClient, claudeRoute } from "@/lib/claude";
import { COPILOT_MODEL } from "@/lib/copilot";
import { friendlyError } from "@/lib/forge";
import { createAdminClient } from "@/lib/supabase/admin";
import { GitHubError, publicRepos, readFiles, readRepo, type PublicRepo } from "@/lib/work-check-github";
import {
  QUESTIONS_SYSTEM, READING_SYSTEM, buildReport, cleanLogin, countAuthorship, mergeQuestions, parseRepo, parseTorchQuestions,
  parseTorchReading, questionsPrompt, readingPrompt, rulesQuestions, rulesReading, type AuthorshipFacts, type CheckQuestion, type RepoReading,
} from "@/lib/work-check-torch";

// The applicant's side of a work check (supabase/work-checks.sql, Linear BRA-132), for /check/<token>.
// No account: the emailed link is the key. The raw token lives only in that link and here; the database
// keeps its sha256 and every step goes through the service-role functions, so nothing here trusts the
// browser for more than the link, the project it names and the answers. Torch (lib/work-check-torch.ts)
// writes the questions and, once the answers are in, the result; with no Claude route it uses its rules.

export type OpenCheck = {
  id: string; company: string; role_title: string; state: "sent" | "started" | "submitted" | "reported" | "withdrawn";
  repo_url: string; github_login: string; questions: CheckQuestion[]; expires_at: string;
};
type Fail = { ok: false; message: string };

const TOKEN = /^[A-Za-z0-9_-]{20,128}$/;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const reason = (e: { message?: string; code?: string }) => (e.code === "P0001" ? e.message ?? friendlyError(e) : friendlyError(e));
const GONE: Fail = { ok: false, message: "This link isn't open any more. Ask the company to send a new one." };

/** The check behind a link (marks it opened), or null when the link doesn't open one. */
export async function openWorkCheck(token: string): Promise<OpenCheck | null> {
  if (!TOKEN.test(token)) return null;
  const admin = createAdminClient();
  if (!admin) return null;
  const { data, error } = await admin.rpc("open_work_check", { p_hash: hash(token) });
  if (error || !data) return null;
  const c = data as OpenCheck;
  return { ...c, questions: Array.isArray(c.questions) ? c.questions : [] };
}

const github = (e: unknown): Fail => ({ ok: false, message: e instanceof GitHubError ? e.message : "Couldn't reach GitHub. Try again in a minute." });

/** The public projects of the GitHub account the applicant typed. */
export async function listProjects(token: string, login: string): Promise<{ ok: true; repos: PublicRepo[] } | Fail> {
  const who = cleanLogin(login);
  if (!who) return { ok: false, message: "Type your GitHub username, like ada-lovelace." };
  const c = await openWorkCheck(token);
  if (!c || !["sent", "started"].includes(c.state)) return GONE;
  try {
    const repos = await publicRepos(who);
    return repos.length ? { ok: true, repos } : { ok: false, message: "That account has no public projects. Paste a link to one instead." };
  } catch (e) { return github(e); }
}

type Picked = { login: string; repo: RepoReading; authorship: AuthorshipFacts };
async function pick(login: string, repoInput: string): Promise<Picked | Fail> {
  const who = cleanLogin(login);
  if (!who) return { ok: false, message: "Type your GitHub username first, so Torch can tell which commits are yours." };
  const p = parseRepo(repoInput);
  if (!p) return { ok: false, message: "That isn't a GitHub project link. It looks like github.com/you/project." };
  try {
    const repo = await readRepo(p.owner, p.repo);
    return { login: who, repo, authorship: countAuthorship(repo.commits, who, new Date(), repo.capped) };
  } catch (e) { return github(e); }
}

export type Preview = { ok: true; project: { name: string; fullName: string; url: string; description: string }; authorship: AuthorshipFacts };

/** The project they picked, and their share of its commits, shown the moment they pick it. */
export async function previewProject(token: string, login: string, repo: string): Promise<Preview | Fail> {
  const c = await openWorkCheck(token);
  if (!c || !["sent", "started"].includes(c.state)) return GONE;
  const got = await pick(login, repo);
  if ("ok" in got) return got;
  const r = got.repo;
  return { ok: true, project: { name: r.name, fullName: r.fullName, url: r.url, description: r.description }, authorship: got.authorship };
}

async function torch(system: string, user: string): Promise<string | null> {
  if (claudeRoute() === "off") return null;
  try {
    const res = await (await claudeClient()).messages.create(
      { model: COPILOT_MODEL, max_tokens: 3000, output_config: { effort: "low" }, system, messages: [{ role: "user", content: user }] },
      { timeout: 45_000 },
    );
    return res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  } catch {
    return null;
  }
}

/** Use this project: Torch reads it and writes three questions about it, kept with the check. */
export async function startWorkCheck(token: string, login: string, repoInput: string): Promise<{ ok: true; questions: CheckQuestion[] } | Fail> {
  const c = await openWorkCheck(token);
  if (!c || !["sent", "started"].includes(c.state)) return GONE;
  const got = await pick(login, repoInput);
  if ("ok" in got) return got;
  // The same project again (a reload, a second tap): keep the questions already asked.
  if (c.state === "started" && c.repo_url === got.repo.url && c.github_login === got.login && c.questions.length) return { ok: true, questions: c.questions };
  if (got.repo.commits.length === 0) return { ok: false, message: "That project has no commits yet. Pick one you've worked on." };
  const rules = rulesQuestions(got.repo, got.login);
  const said = await torch(QUESTIONS_SYSTEM, questionsPrompt(got.repo, got.authorship));
  const questions = mergeQuestions(said ? parseTorchQuestions(said, got.repo) : [], rules);
  const admin = createAdminClient();
  if (!admin) return GONE;
  const { error } = await admin.rpc("start_work_check", { p_hash: hash(token), p_repo: got.repo.url, p_login: got.login, p_authorship: got.authorship, p_questions: questions });
  if (error) return { ok: false, message: reason(error) };
  return { ok: true, questions };
}

const send = z.object({
  answers: z.array(z.string().trim().min(10, "Each answer needs a sentence or two.").max(1500, "Keep each answer under 1,500 characters.")).min(1).max(5),
  voucher: z.union([z.literal(""), z.string().trim().toLowerCase().email("That isn't an email address.").max(254)]),
});

/** Send it: the answers (and who saw the work, if they named someone), then Torch's report. */
export async function sendWorkCheck(token: string, answers: string[], voucher: string): Promise<{ ok: true } | Fail> {
  const v = send.safeParse({ answers, voucher: voucher.trim() });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Check your answers." };
  const c = await openWorkCheck(token);
  if (!c || c.state !== "started") return GONE;
  if (v.data.answers.length !== c.questions.length) return { ok: false, message: "Answer every question." };
  const admin = createAdminClient();
  if (!admin) return GONE;
  const { error } = await admin.rpc("submit_work_check", { p_hash: hash(token), p_answers: v.data.answers, p_voucher_email: v.data.voucher });
  if (error) return { ok: false, message: reason(error) };
  // Sent. The report is Torch's job from here: a slip in it never undoes what the applicant did.
  await report(c, v.data.answers).catch((e) => console.error("work check report", c.id, e));
  return { ok: true };
}

async function report(c: OpenCheck, answers: string[]) {
  const admin = createAdminClient();
  if (!admin) return;
  // The authorship as the applicant saw it when they picked the project (kept by start_work_check).
  const { data: row } = await admin.from("work_checks").select("authorship").eq("id", c.id).maybeSingle();
  const p = parseRepo(c.repo_url);
  const repo = p ? await readRepo(p.owner, p.repo).catch(() => null) : null;
  const kept = row?.authorship as AuthorshipFacts | undefined;
  const a: AuthorshipFacts = kept && typeof kept.theirs === "number" ? kept : countAuthorship(repo?.commits ?? [], c.github_login, new Date(), repo?.capped);
  const r: RepoReading = repo ?? { owner: p?.owner ?? "", name: p?.repo ?? "", fullName: p ? `${p.owner}/${p.repo}` : "", url: c.repo_url, description: "", readme: "", files: [], commits: [], capped: false };
  let reading = rulesReading(a, c.questions, answers, r.readme);
  if (repo && claudeRoute() !== "off") {
    const paths = c.questions.map((q) => q.where).filter((w) => repo.files.some((f) => f.path === w));
    const code = await readFiles(r.owner, r.name, paths).catch(() => []);
    const said = await torch(READING_SYSTEM, readingPrompt(r, a, c.questions, answers, code));
    if (said) reading = parseTorchReading(said, a, c.questions, answers, r.readme);
  }
  const rep = buildReport(r, reading);
  const { error } = await admin.rpc("record_work_check_report", { p_id: c.id, p_result: reading.result, p_reasons: reading.reasons, p_flags: reading.flags, p_report: rep });
  if (error) throw new Error(error.message);
}
