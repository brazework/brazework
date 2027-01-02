"use client";
import { ArrowLeft, Check, CheckCircle2, FileCode2, GitCommitHorizontal, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/forge";
import type { PublicRepo } from "@/lib/work-check-github";
import { listProjects, previewProject, sendWorkCheck, startWorkCheck, type OpenCheck, type Preview } from "@/lib/work-check-applicant";
import { yourShareLine } from "@/lib/work-check-torch";

// The applicant's five minutes (Linear BRA-132; design 2026-12-09, artboard 2): a welcome that names
// the company and says what the applicant controls; pick a project and see their share of its commits at
// once; Torch's questions one at a time, each naming the file or commit it's about; what the
// company will see, with an optional person who saw the work; then done. Phone first.

const LABELS = ["About 5 minutes", "Step 1 of 3", "Step 2 of 3", "Step 3 of 3", "Done"];
const field = "mt-1.5 w-full rounded-xl border border-line bg-bg px-3.5 py-3 text-base outline-none transition focus:border-line-strong";
const MIN = 10;

export function CheckFlow({ token, check }: { token: string; check: OpenCheck }) {
  const resumed = check.state === "started" && check.questions.length > 0;
  const [step, setStep] = useState(resumed ? 2 : 0);
  const [login, setLogin] = useState(check.github_login);
  const [repos, setRepos] = useState<PublicRepo[] | null>(null);
  const [byLink, setByLink] = useState(false);
  const [link, setLink] = useState("");
  const [picked, setPicked] = useState(resumed ? check.repo_url : "");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [questions, setQuestions] = useState(check.questions);
  const [qi, setQi] = useState(0);
  const [answers, setAnswers] = useState<string[]>(check.questions.map(() => ""));
  const [voucher, setVoucher] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState("");

  // Back where they left off (a reload after Torch asked): the project they picked, counted again for the review.
  useEffect(() => {
    if (resumed) previewProject(token, check.github_login, check.repo_url).then((p) => { if (p.ok) setPreview(p); });
  }, [resumed, token, check.github_login, check.repo_url]);

  const run = (what: string, fn: () => Promise<void>) => start(async () => { setError(""); setBusy(what); try { await fn(); } finally { setBusy(""); } });
  const list = () => run("list", async () => {
    const r = await listProjects(token, login);
    if (!r.ok) { setError(r.message); setRepos(null); return; }
    setRepos(r.repos);
  });
  const choose = (url: string) => run(`pick:${url}`, async () => {
    setPicked(url); setPreview(null);
    const p = await previewProject(token, login, url);
    if (!p.ok) { setError(p.message); setPicked(""); return; }
    setPreview(p); setPicked(p.project.url);
  });
  const use = () => run("use", async () => {
    const r = await startWorkCheck(token, login, picked);
    if (!r.ok) { setError(r.message); return; }
    if (r.questions.length !== questions.length || r.questions.some((q, i) => q.q !== questions[i]?.q)) setAnswers(r.questions.map(() => ""));
    setQuestions(r.questions); setQi(0); setStep(2);
  });
  const sendIt = () => run("send", async () => {
    const r = await sendWorkCheck(token, answers, voucher);
    if (!r.ok) { setError(r.message); return; }
    setStep(4);
  });

  if (step === 4) return <Done company={check.company} />;
  const q = questions[qi];
  const answer = answers[qi] ?? "";
  const ready = answer.trim().length >= MIN;
  const a = preview?.authorship;

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-7" data-step={step}>
      <div className="flex items-center justify-between text-xs text-faint"><span>Work check</span><span data-testid="step-label">{LABELS[step]}</span></div>
      <div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <div key={i} className={cn("h-1 rounded-full", i < step ? "bg-accent" : "bg-surface-2")} />)}
      </div>

      {step === 0 && (
        <div className="mt-6">
          <div className="grid size-11 place-items-center rounded-xl bg-surface-2 text-lg font-semibold" aria-hidden="true">{check.company.slice(0, 1).toUpperCase()}</div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-balance">{check.company} wants to see your work.</h1>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-text-2">For the {check.role_title} role. Show one project you built and answer three short questions about it. It takes about five minutes, and you don&apos;t need an account.</p>
          <div className="mt-5 rounded-xl border border-line bg-surface-2/50 p-4">
            <p className="text-sm font-semibold">You stay in control</p>
            <ul className="mt-2.5 flex flex-col gap-2 text-sm text-text-2">
              {["You pick the project. Torch reads only that one.", `You see what ${check.company} gets before you send.`, "Free for you, always."].map((x) => (
                <li key={x} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden="true" />{x}</li>
              ))}
            </ul>
          </div>
          <Button size="lg" className="mt-6 w-full" onClick={() => setStep(1)}>Start</Button>
        </div>
      )}

      {step === 1 && (
        <div className="mt-6">
          <h2 className="text-xl font-semibold tracking-tight">Pick a project</h2>
          <p className="mt-1.5 text-sm text-muted">Pick the one that best shows how you work. Torch checks which commits are yours.</p>
          <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (!byLink) list(); }}>
            <label className="text-sm font-medium" htmlFor="wc-login">Your GitHub username</label>
            <div className="flex gap-2">
              <input id="wc-login" value={login} onChange={(e) => setLogin(e.target.value)} placeholder="ada-lovelace" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" maxLength={60} className={field} />
              {!byLink && <Button type="submit" variant="outline" size="lg" className="mt-1.5 shrink-0" disabled={pending || !login.trim()}>{busy === "list" ? <Loader2 className="size-4 animate-spin" /> : "Show"}</Button>}
            </div>
            <p className="mt-1.5 text-xs text-faint">A username you type counts as claimed, not checked. The company sees that.</p>
          </form>

          {byLink ? (
            <form className="mt-4" onSubmit={(e) => { e.preventDefault(); choose(link); }}>
              <label className="text-sm font-medium" htmlFor="wc-link">Link to a public GitHub project</label>
              <div className="flex gap-2">
                <input id="wc-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="github.com/you/project" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={200} className={field} />
                <Button type="submit" variant="outline" size="lg" className="mt-1.5 shrink-0" disabled={pending || !link.trim() || !login.trim()}>Check</Button>
              </div>
              <button type="button" className="mt-2 text-sm font-medium underline underline-offset-4" onClick={() => { setByLink(false); setError(""); }}>List my projects instead</button>
            </form>
          ) : (
            <>
              {repos && (
                <ul className="mt-4 flex flex-col gap-2" aria-label="Your public projects">
                  {repos.map((r) => {
                    const on = picked === r.url;
                    return (
                      <li key={r.url}>
                        <button type="button" onClick={() => choose(r.url)} disabled={pending} aria-pressed={on}
                          className={cn("flex w-full flex-col gap-1 rounded-xl border bg-surface px-4 py-3 text-left transition", on ? "border-accent ring-1 ring-accent" : "border-line hover:border-line-strong")}>
                          <span className="flex items-baseline justify-between gap-2"><span className="font-medium">{r.name}</span>{r.language && <span className="text-xs text-faint">{r.language}</span>}</span>
                          {r.description && <span className="text-sm text-muted">{r.description}</span>}
                          {busy === `pick:${r.url}` && <span className="flex items-center gap-1.5 text-sm text-muted"><Loader2 className="size-3.5 animate-spin" /> Counting your commits…</span>}
                          {on && a && <span className="text-sm font-medium text-ok" data-testid="share">{yourShareLine(a)}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <button type="button" className="mt-3 text-sm font-medium underline underline-offset-4" onClick={() => { setByLink(true); setError(""); }}>Paste a link instead</button>
            </>
          )}

          {byLink && preview && (
            <div className="mt-4 rounded-xl border border-accent bg-surface px-4 py-3 ring-1 ring-accent">
              <p className="font-medium">{preview.project.name}</p>
              {preview.project.description && <p className="text-sm text-muted">{preview.project.description}</p>}
              <p className="mt-1 text-sm font-medium text-ok" data-testid="share">{yourShareLine(preview.authorship)}</p>
            </div>
          )}
          {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
          <Button size="lg" className="mt-6 w-full" disabled={pending || !preview || !picked} onClick={use}>
            {busy === "use" ? <><Loader2 className="size-4 animate-spin" /> Torch is reading your project…</> : "Use this project"}
          </Button>
          <button type="button" className="mt-3 flex items-center gap-1 text-sm text-muted" onClick={() => setStep(0)}><ArrowLeft className="size-3.5" /> Back</button>
        </div>
      )}

      {step === 2 && q && (
        <div className="mt-6">
          <p className="text-xs font-medium text-muted">Question {qi + 1} of {questions.length} · {q.by === "torch" ? "from Torch, about your code" : "about your code"}</p>
          <h2 className="mt-2 text-xl font-semibold leading-snug tracking-tight" data-testid="question">{q.q}</h2>
          <p className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-md bg-surface-2 px-2 py-1 font-mono text-xs text-text-2" data-testid="where">
            {/^commit /.test(q.where) ? <GitCommitHorizontal className="size-3.5 shrink-0" aria-hidden="true" /> : <FileCode2 className="size-3.5 shrink-0" aria-hidden="true" />}<span className="truncate">{q.where}</span>
          </p>
          <label className="mt-5 block text-sm font-medium" htmlFor="wc-answer">Your answer, in your own words</label>
          <textarea id="wc-answer" value={answer} rows={6} maxLength={1500} placeholder="A few sentences is plenty."
            onChange={(e) => setAnswers((all) => all.map((x, i) => (i === qi ? e.target.value : x)))} className={cn(field, "resize-y leading-relaxed")} />
          <p className="mt-1.5 text-xs text-faint">No time limit. Talking it through out loud? Tap the mic on your keyboard.</p>
          <Button size="lg" className="mt-6 w-full" disabled={!ready} onClick={() => (qi < questions.length - 1 ? setQi(qi + 1) : setStep(3))}>
            {qi < questions.length - 1 ? "Next question" : "Review what you'll send"}
          </Button>
          <button type="button" className="mt-3 flex items-center gap-1 text-sm text-muted" onClick={() => (qi > 0 ? setQi(qi - 1) : setStep(1))}>
            <ArrowLeft className="size-3.5" /> {qi > 0 ? "Previous question" : "Pick another project"}
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="mt-6">
          <h2 className="text-xl font-semibold tracking-tight">This is what {check.company} will see</h2>
          <dl className="mt-4 divide-y divide-line rounded-xl border border-line text-sm">
            <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-muted">Project</dt><dd className="text-right font-medium">{preview?.project.name ?? picked.replace("https://github.com/", "")}</dd></div>
            <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-muted">Your commits</dt><dd className="text-right font-medium" data-testid="review-share">{a ? (a.total ? `${Math.round((a.theirs / a.total) * 100)}% (${a.theirs} of ${a.total})` : "None yet") : "…"}</dd></div>
            <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-muted">Answers</dt><dd className="text-right font-medium">{answers.filter((x) => x.trim().length >= MIN).length} of {questions.length}</dd></div>
            <div className="px-4 py-3 text-xs text-faint" data-testid="also-shown">{check.company} also gets Torch&apos;s notes on your answers and a short result (green, yellow or red) with its reasons and any warning signs. Torch explains; their team decides. Not shared: your other projects, your email history, anything private.</div>
          </dl>
          <label className="mt-5 block text-sm font-medium" htmlFor="wc-voucher">Someone who saw you build it <span className="font-normal text-faint">(optional)</span></label>
          <input id="wc-voucher" type="email" value={voucher} onChange={(e) => setVoucher(e.target.value)} placeholder="mentor@school.edu" autoComplete="off" maxLength={254} className={field} />
          <p className="mt-1.5 text-xs text-faint">We keep this with your check. Nobody is emailed yet.</p>
          {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
          <Button size="lg" className="mt-6 w-full" disabled={pending} onClick={sendIt}>
            {busy === "send" ? <><Loader2 className="size-4 animate-spin" /> Sending…</> : `Send to ${check.company}`}
          </Button>
          <Button size="lg" variant="outline" className="mt-2 w-full" disabled={pending} onClick={() => { setQi(0); setStep(2); }}>Change an answer</Button>
        </div>
      )}
    </section>
  );
}

export function Done({ company, again = false }: { company: string; again?: boolean }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-7" data-step={4}>
      <CheckCircle2 className="size-8 text-ok" aria-hidden="true" />
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">{again ? "Sent." : "Sent. Nice work."}</h1>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-text-2">{company} has your project and answers. Torch&apos;s report explains, and their team decides.</p>
      <div className="mt-5 rounded-xl border border-line p-4">
        <p className="text-sm font-semibold">Keep it for the next application</p>
        <p className="mt-1 text-sm text-muted">Start a free Brazework record and add this project, so the next company can see it without asking again.</p>
        <Link href="/signup?ref=work-check" className="mt-3 inline-flex text-sm font-medium underline underline-offset-4">Save it to my record →</Link>
      </div>
    </section>
  );
}
