"use client";
import { emberCreditCost } from "@/lib/ember-credits";
import { AnimatePresence, motion } from "motion/react";
import { BadgeCheck, CheckCircle2, ExternalLink, Loader2, Lock, Pencil, Plus, Share2, Sparkles, Trash2, X, Link as LinkIcon } from "lucide-react";
import Link from "next/link";
import { useCopilot } from "@/components/copilot/use-copilot";
import { importFromGitHub } from "@/lib/connectors/actions";
import type { ProjectDraft } from "@/lib/connectors/github";
import { StackPicker } from "@/components/projects/stack-picker";
import { AddMilestone, MilestoneLog, type Club, type Milestone } from "./milestones";
import { cleanLink, workSource, type WorkSource } from "@/lib/work-link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { chipCls } from "@/components/app/page-ui";
import { Button, Field, inputCls } from "@/components/ui";
import { ALL_TOPICS, cn, timeAgo } from "@/lib/forge";
import { deleteProject, saveProject, setProjectPrivate, shareProject, updateProfileBasics, type ProjectState } from "@/lib/projects";
import { submitWithoutReset } from "@/lib/submit";
import { askTorch } from "@/lib/ember-bar";
import { askConfirm } from "@/components/app/confirm-dialog";
import { LAST_STEP, PROJECT_STEPS, nextStep, prevStep, topicChips, torchProjectAsk, type ProjectStart } from "@/lib/project-steps";

export type ProjectView = {
  id: string;
  title: string;
  summary: string;
  status: "in_progress" | "completed";
  year: number | null;
  tags: string[];
  private: boolean;
  updated_at: string;
  details: string | null;
  link: string | null;
  milestones?: Milestone[];
  tools?: string[];
  specs?: { label: string; value: string }[];
  // A club project (supabase/club-projects.sql): the club it belongs to, shown as "with <club>".
  club?: { id: string; name: string } | null;
  // False where the viewer builds on it but doesn't run it (a teammate on a club project).
  canEdit?: boolean;
};

const initial: ProjectState = { ok: false, message: "" };

export function EditProfile({ headline, bio }: { headline: string; bio: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [saved, setSaved] = useState(false);
  const [state, action, pending] = useActionState(async (previous: ProjectState, form: FormData) => {
    const result = await updateProfileBasics(previous, form);
    if (result.ok) {
      setSaved(true);
      dialog.current?.close();
    }
    return result;
  }, initial);

  return (
    <>
      <button id="edit-profile" type="button" disabled={pending} onClick={() => {
        const element = dialog.current;
        element?.querySelector("form")?.reset();
        setSaved(false);
        element?.showModal();
        element?.querySelector<HTMLInputElement>('input[name="headline"]')?.focus();
      }} className="inline-flex h-8 scroll-mt-24 items-center gap-1.5 rounded-md bg-text px-3 text-[13px] font-medium text-surface transition hover:opacity-90 active:scale-[0.98]">
        <Pencil aria-hidden="true" className="size-3.5" /> Edit profile
      </button>
      <span role="status" className="sr-only">{saved ? "Profile saved." : ""}</span>
      <dialog ref={dialog} onCancel={(event) => { if (pending) event.preventDefault(); }} onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        if (!pending) dialog.current?.close();
      }} aria-labelledby="edit-profile-title" className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100%-2rem))] overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-text shadow-[var(--shadow)] backdrop:bg-black/60">
        <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-4 p-4 sm:p-6">
          <header className="flex items-start justify-between gap-3">
            <div>
              <h2 id="edit-profile-title" className="text-xl font-semibold tracking-tight">Edit profile</h2>
              <p className="mt-1 text-sm text-muted">Update what people read when they open your profile.</p>
            </div>
            <button type="button" aria-label="Close profile editor" onClick={() => dialog.current?.close()} disabled={pending} className="grid size-10 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-hover hover:text-text">
              <X aria-hidden="true" className="size-5" />
            </button>
          </header>
          <Field label="Headline"><input name="headline" defaultValue={headline} maxLength={200} className={inputCls} /></Field>
          <Field label="Bio"><textarea name="bio" defaultValue={bio} maxLength={2000} rows={5} className={cn(inputCls, "h-auto resize-y py-3 leading-relaxed")} /></Field>
          {state.message && !state.ok && <p role="alert" className="text-sm text-danger">{state.message}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <Link href="/settings#profile" onClick={() => dialog.current?.close()} className="inline-flex min-h-10 items-center text-sm font-medium text-text-2 underline-offset-4 hover:underline">More profile settings</Link>
            <Button type="submit" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Save changes</Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

const meta = (p: ProjectView) => (p.status === "completed" ? `Completed${p.year ? ` ${p.year}` : ""}` : `In progress · updated ${timeAgo(p.updated_at)}`);
const safeLink = (l: string | null) => (l && /^https?:\/\/\S+$/i.test(l) ? l : null);

export function ProjectCard({ project, own, interests, copilot = false, clubs, vouches = false, backing = false, stack = false, specsOn = false, field, professional = false, showUnsigned = false }: { project: ProjectView; own: boolean; interests: string[]; copilot?: boolean; clubs?: Club[]; vouches?: boolean; backing?: boolean; stack?: boolean; specsOn?: boolean; field?: string | null; professional?: boolean; showUnsigned?: boolean }) {
  const verified = (project.milestones ?? []).filter((m) => m.status === "verified").length;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const link = safeLink(project.link);
  const edit = own && project.canEdit !== false;
  const act = (fn: () => Promise<ProjectState>) => start(async () => { const r = await fn(); setMsg(r.ok ? r.message : r.message); });

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow)] transition hover:border-line-strong">
      {/* No banner strip (Record redesign, 2026-11-30): what's signed sits beside the title, in the
          seal's green, so a recruiter scanning a record still sees each build's standing first. */}
      <div className="flex flex-1 flex-col p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-[15px] leading-snug font-semibold tracking-[-0.01em]"><Link href={`/projects/${project.id}`} className="hover:underline">{project.title}</Link></h3>
        <span className="flex shrink-0 items-center gap-1.5 pt-0.5">
          {verified > 0 && <span className="inline-flex items-center gap-1 text-[12px] font-medium text-ok"><BadgeCheck className="size-3.5" /> {verified} signed</span>}
          {project.private && <span className="inline-flex items-center gap-1 rounded-md border border-line px-1.5 text-[11px] leading-5 text-muted"><Lock className="size-3" /> Private</span>}
        </span>
      </div>
      <p suppressHydrationWarning className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
        {project.status === "completed" ? <CheckCircle2 className="size-3.5 text-ok" /> : <span className="relative flex size-2"><span className="absolute inset-0 animate-ping rounded-full bg-accent opacity-50" /><span className="relative size-2 rounded-full bg-accent" /></span>}
        {meta(project)}
      </p>
      {project.club && <p className="mt-1 text-xs text-muted">with <Link href={`/c/${project.club.id}`} className="font-medium text-text-2 hover:underline">{project.club.name}</Link></p>}
      <p className="mt-2.5 text-[13.5px] leading-relaxed text-text-2">{project.summary}</p>
      {project.tags.length > 0 && <div className="mt-2.5 flex flex-wrap gap-1">{project.tags.map((t) => <span key={t} className="rounded-md border border-line px-1.5 text-[11.5px] leading-5 text-muted">#{t}</span>)}</div>}
      {!!project.tools?.length && <p className="mt-2 truncate text-xs text-muted"><span className="text-faint">Built with</span> {project.tools.slice(0, 5).join(" · ")}{project.tools.length > 5 ? ` +${project.tools.length - 5}` : ""}</p>}
      {project.milestones && <MilestoneLog items={project.milestones} own={own} projectPrivate={project.private} professional={professional} />}
      {own && clubs && <div className="mt-3"><AddMilestone projectId={project.id} projectTitle={project.title} clubs={clubs} vouches={vouches} backing={backing} field={field} professional={professional} showUnsigned={showUnsigned} /></div>}
      {(project.details || link) && (
        <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="mt-4 inline-flex items-center gap-1.5 self-start rounded-full bg-surface-2 px-3 py-1.5 text-xs font-medium text-text-2 transition hover:bg-hover hover:text-text">
          {open ? "Hide write-up" : "Read the write-up"}
          <motion.span animate={{ rotate: open ? 45 : 0 }} className="inline-flex"><Plus className="size-3.5" /></motion.span>
        </button>
      )}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
            <div className="mt-3 rounded-2xl border border-line bg-surface-2 p-4 text-sm leading-relaxed whitespace-pre-wrap text-text-2">
              {project.details}
              {link && <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="mt-3 flex items-center gap-1.5 text-text underline underline-offset-4"><ExternalLink className="size-3.5" /> {new URL(link).hostname}</a>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {edit && (
        <div className="-mx-4 -mb-2.5 mt-auto flex flex-wrap items-center gap-0.5 border-t border-line px-2.5 pt-1.5">
          <IconBtn label="Edit" onClick={() => setEditing(true)}><Pencil className="size-4" /></IconBtn>
          <IconBtn label="Share to feed" onClick={() => setSharing((v) => !v)}><Share2 className="size-4" /></IconBtn>
          <IconBtn label={project.private ? "Make public" : "Make private"} onClick={() => act(() => setProjectPrivate(project.id, !project.private))} disabled={pending}><Lock className="size-4" /></IconBtn>
          <IconBtn label="Delete" onClick={async () => { if (await askConfirm({ title: `Delete ${project.title}?`, body: "Its milestones and the posts about it are removed too. This can't be undone.", confirmLabel: "Delete project", danger: true })) act(() => deleteProject(project.id)); }} disabled={pending}><Trash2 className="size-4" /></IconBtn>
          {msg && <span className="ml-1 text-xs text-muted">{msg}</span>}
        </div>
      )}
      {sharing && <ShareBox id={project.id} title={project.title} onDone={(m) => { setSharing(false); setMsg(m); }} />}
      {editing && <ProjectDialog project={project} interests={interests} copilot={copilot} stack={stack} specsOn={specsOn} onClose={() => setEditing(false)} />}
      </div>
    </article>
  );
}

const FILTERS = [
  { id: "all", label: "All" },
  { id: "in_progress", label: "In progress" },
  { id: "completed", label: "Completed" },
] as const;

// The project grid with All / In progress / Completed filters; cards glide into their new spots.
export function ProjectGrid({ projects, own, interests, copilot = false, clubs, vouches = false, backing = false, stack = false, specsOn = false, field, professional = false, showUnsigned = false }: { projects: ProjectView[]; own: boolean; interests: string[]; copilot?: boolean; clubs?: Club[]; vouches?: boolean; backing?: boolean; stack?: boolean; specsOn?: boolean; field?: string | null; professional?: boolean; showUnsigned?: boolean }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const shown = filter === "all" ? projects : projects.filter((p) => p.status === filter);
  const count = (id: string) => (id === "all" ? projects.length : projects.filter((p) => p.status === id).length);
  return (
    <>
      {projects.length > 1 && (
        <div role="radiogroup" aria-label="Filter projects" className="mb-3 inline-flex gap-0.5 rounded-lg border border-line bg-surface-2/60 p-0.5">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" role="radio" aria-checked={filter === f.id} onClick={() => setFilter(f.id)} className={cn("relative h-7 rounded-md px-2.5 text-[13px] transition", filter === f.id ? "font-medium text-text" : "text-muted hover:text-text")}>
              {filter === f.id && <motion.span layoutId="project-filter" className="absolute inset-0 rounded-md bg-surface shadow-[var(--shadow)]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative">{f.label} · {count(f.id)}</span>
            </button>
          ))}
        </div>
      )}
      <motion.div layout className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((pr) => (
            <motion.div key={pr.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.25 }}>
              <ProjectCard project={pr} own={own} interests={interests} copilot={copilot} clubs={clubs} vouches={vouches} backing={backing} stack={stack} specsOn={specsOn} field={field} professional={professional} showUnsigned={showUnsigned} />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      {projects.length > 0 && !shown.length && <p className="text-sm text-muted">No {filter === "completed" ? "completed" : "in-progress"} projects yet.</p>}
    </>
  );
}

function IconBtn({ label, children, ...rest }: { label: string; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={label} title={label} className="grid size-8 place-items-center rounded-md text-muted transition hover:bg-hover hover:text-text disabled:opacity-50 [&_svg]:size-3.5" {...rest}>
      {children}
    </button>
  );
}

function ShareBox({ id, title, onDone }: { id: string; title: string; onDone: (m: string) => void }) {
  const [body, setBody] = useState(`Working on ${title}. `);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="mt-3 flex flex-col gap-2">
      <label className="sr-only" htmlFor={`share-${id}`}>Post about this project</label>
      <textarea id={`share-${id}`} value={body} onChange={(e) => setBody(e.target.value)} maxLength={3000} rows={3} className={cn(inputCls, "h-auto resize-none py-2.5 text-sm")} />
      {err && <p role="alert" className="text-xs text-danger">{err}</p>}
      <Button className="self-end" disabled={pending || !body.trim()} onClick={() => start(async () => { const r = await shareProject(id, body); if (r.ok) onDone(r.message); else setErr(r.message); })}>
        {pending && <Loader2 className="size-4 animate-spin" />} Post to feed
      </Button>
    </div>
  );
}

// club: a new club project (supabase/club-projects.sql), for the club's owners and admins.
export function ProjectEditor({ interests, copilot = false, stack = false, specsOn = false, club }: { interests: string[]; copilot?: boolean; stack?: boolean; specsOn?: boolean; club?: { id: string; name: string; isClass?: boolean } }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus className="size-4" /> {club ? "New project" : "Add project"}</Button>
      {open && <ProjectDialog interests={interests} copilot={copilot} stack={stack} specsOn={specsOn} club={club} onClose={() => setOpen(false)} />}
    </>
  );
}

function ProjectDialog({ project, interests, onClose, copilot = false, stack = false, specsOn = false, club }: { project?: ProjectView; interests: string[]; onClose: () => void; copilot?: boolean; stack?: boolean; specsOn?: boolean; club?: { id: string; name: string; isClass?: boolean } }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [details, setDetails] = useState(project?.details ?? "");
  const [tools, setTools] = useState<string[]>(project?.tools ?? []);
  const [summaryText, setSummaryText] = useState(project?.summary ?? "");
  const ai = useCopilot();
  // A new project goes in steps (lib/project-steps.ts); editing one keeps the whole form on one page.
  const stepped = !project;
  const [step, setStep] = useState(0);
  const stepBoxes = useRef<(HTMLDivElement | null)[]>([]);
  // How a new project starts: typed in, told to Torch in a sentence, or from a link to the work.
  // Torch drafts personal projects only: a club's project is started here, on the club's page.
  const torchOn = copilot && !club;
  const [start, setStart] = useState<ProjectStart>("type");
  const [torchWords, setTorchWords] = useState("");
  // Import from GitHub: fills the form from a public repo; the member reviews it before saving.
  const [repoUrl, setRepoUrl] = useState("");
  const [importing, startImport] = useTransition();
  const [importMsg, setImportMsg] = useState("");
  const [imported, setImported] = useState<ProjectDraft | null>(null);
  const [linked, setLinked] = useState<WorkSource | null>(null);
  const source = workSource(repoUrl);
  // Start from a link (2026-11-26): GitHub is imported as before; any other place work lives (Onshape,
  // Fusion, Drive, a video, Figma…) fills the project's link and adds the tool it implies.
  const runImport = () => startImport(async () => {
    setImportMsg(""); setLinked(null);
    if (!source) { setImportMsg("Paste a link to your work: a repo, a CAD model, a doc or a video."); return; }
    if (source.id !== "github") {
      const el = formRef.current?.elements.namedItem("link");
      if (el instanceof HTMLInputElement) el.value = cleanLink(repoUrl);
      if (source.tool) setTools((t) => (t.includes(source.tool!) ? t : [...t, source.tool!]));
      setLinked(source);
      setStart("type");
      return;
    }
    const r = await importFromGitHub(repoUrl);
    if (!r.ok) { setImportMsg(r.message); return; }
    const d = r.draft;
    const form = formRef.current;
    const put = (name: string, value: string) => { const el = form?.elements.namedItem(name); if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.value = value; };
    put("title", d.title); put("summary", d.summary); put("link", d.link);
    setDetails(d.details); setStatus(d.status); setTags(d.tags); setSummaryText(d.summary); if (d.tools?.length) setTools(d.tools);
    if (d.year) requestAnimationFrame(() => put("year", d.year));
    setImported(d);
    setStart("type");
  });
  // Hand it to Torch: the bar at the top drafts the project card, which the member checks and adds.
  const torchAsk = torchProjectAsk(torchWords);
  const sendToTorch = () => { if (!torchAsk) return; askTorch(torchAsk); onClose(); };
  // Copilot drafts the write-up from the title, summary and whatever notes are already in the box.
  const writeUp = () => {
    const f = new FormData(formRef.current ?? undefined);
    const notes = details.trim() || String(f.get("summary") ?? "");
    void ai.run({ task: "writeup", input: notes || "No notes yet.", title: String(f.get("title") ?? "").slice(0, 120), summary: String(f.get("summary") ?? "").slice(0, 600) }, (full) => setDetails(full.slice(0, 5000)));
  };
  const ref = useRef<HTMLDialogElement>(null);
  const [state, action, pending] = useActionState(saveProject, initial);
  const [status, setStatus] = useState(project?.status ?? "in_progress");
  const [tags, setTags] = useState<string[]>(project?.tags ?? []);
  // Topics to pick from: your interests first, then everything else.
  const options = [...new Set([...interests, ...ALL_TOPICS])];
  const chips = topicChips(interests, ALL_TOPICS, tags);
  const addTag = (t: string) => { if (t && !tags.includes(t) && tags.length < 3) setTags([...tags, t]); };

  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => { if (state.ok) onClose(); }, [state.ok, onClose]);

  const shown = (n: number) => !stepped || step === n;
  // Next checks only this step's fields (the browser's own messages), then moves on and focuses the first field.
  const goTo = (n: number) => {
    setStep(n);
    requestAnimationFrame(() => {
      stepBoxes.current[n]?.querySelector<HTMLElement>("input:not([type=hidden]):not([type=checkbox]), textarea, select")?.focus();
      ref.current?.scrollTo({ top: 0 });
    });
  };
  const next = () => {
    const box = stepBoxes.current[step];
    const bad = [...(box?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea") ?? [])].find((el) => !el.checkValidity());
    if (bad) { bad.reportValidity(); return; }
    goTo(nextStep(step));
  };
  // Enter in a one-line field moves to the next step rather than saving half a project.
  const onKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (!stepped || step === LAST_STEP || e.defaultPrevented || e.key !== "Enter" || !(e.target instanceof HTMLInputElement) || e.target.type === "checkbox") return;
    e.preventDefault();
    next();
  };
  const title = project ? "Edit project" : club ? `New ${club.name} project` : "Add a project";

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="m-auto max-h-[90dvh] w-[min(640px,calc(100vw-24px))] overflow-y-auto rounded-3xl border border-line bg-surface p-0 text-text shadow-[var(--shadow)] backdrop:bg-bg/70 backdrop:backdrop-blur-sm"
    >
      <form ref={formRef} onSubmit={submitWithoutReset(action)} onKeyDown={onKeyDown} className="flex flex-col gap-4 p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
            {stepped && <p className="mt-0.5 text-sm text-muted">{PROJECT_STEPS[step].hint}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-hover hover:text-text"><X className="size-4" /></button>
        </div>
        {stepped && (
          <ol aria-label="Steps" className="grid grid-cols-3 gap-2">
            {PROJECT_STEPS.map((s, i) => (
              <li key={s.id}>
                <button type="button" disabled={i >= step} onClick={() => goTo(i)} aria-current={i === step ? "step" : undefined} className="group flex w-full flex-col gap-1.5 text-left disabled:cursor-default">
                  <span className={cn("h-1 rounded-full transition-colors duration-300", i <= step ? "bg-text" : "bg-line")} />
                  <span className={cn("text-[11px] font-medium", i === step ? "text-text" : i < step ? "text-muted group-hover:text-text" : "text-faint")}>{i + 1}. {s.title}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
        <input type="hidden" name="id" value={project?.id ?? ""} />
        {club && !project && <input type="hidden" name="community_id" value={club.id} />}
        <input type="hidden" name="status" value={status} />
        {tags.map((t) => <input key={t} type="hidden" name="tags" value={t} />)}

        {/* 1. What is it? */}
        <div ref={(el) => { stepBoxes.current[0] = el; }} hidden={!shown(0)} className={cn("flex flex-col gap-4", stepped && "step-in")}>
          {stepped && (
            <div role="radiogroup" aria-label="How do you want to start?" className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-2 p-1">
              {([["type", "Type it in", Pencil], ...(torchOn ? [["torch", "Tell Torch", Sparkles]] : []), ["link", "From a link", LinkIcon]] as [ProjectStart, string, typeof Pencil][]).map(([id, label, Icon]) => (
                <button key={id} type="button" role="radio" aria-checked={start === id} onClick={() => setStart(id)} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-sm text-muted transition aria-checked:bg-surface aria-checked:text-text aria-checked:shadow-sm">
                  <Icon className="size-3.5" /> {label}
                </button>
              ))}
            </div>
          )}
          {stepped && start === "torch" && (
            <div className="glass-card flex flex-col gap-2 rounded-2xl p-3">
              <label htmlFor="torch-project" className="text-sm font-medium">Tell Torch about it, in your own words</label>
              <textarea id="torch-project" value={torchWords} onChange={(e) => setTorchWords(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); sendToTorch(); } }} maxLength={600} rows={3} placeholder="A line-following robot for my robotics class: Arduino, two IR sensors, it finished the track in 41 seconds." className={cn(inputCls, "h-auto resize-none py-2.5 text-sm")} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-faint">Torch drafts the card at the top of the page. You check it, then add it.</span>
                <Button type="button" onClick={sendToTorch} disabled={!torchAsk}><Sparkles className="size-4" /> Draft it with Torch</Button>
              </div>
            </div>
          )}
          {stepped && start === "link" && (
            <div className="glass-card rounded-2xl p-3">
              <label htmlFor="gh-url" className="flex items-center gap-1.5 text-xs font-medium text-muted"><LinkIcon className="size-3.5" /> Start from a link</label>
              <p className="mt-0.5 text-xs text-faint">A repo, a CAD model, a doc, a video: wherever the work lives.</p>
              <div className="mt-2 flex gap-2">
                <input id="gh-url" value={repoUrl} onChange={(e) => { setRepoUrl(e.target.value); setLinked(null); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); runImport(); } }} placeholder="github.com/…, cad.onshape.com/…, docs.google.com/…" className={cn(inputCls, "h-10 flex-1")} />
                <Button type="button" variant="outline" onClick={runImport} disabled={importing || !repoUrl.trim()}>{importing ? <Loader2 className="size-4 animate-spin" /> : source?.id === "github" ? "Import" : "Use link"}</Button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Where work can come from">
                {["GitHub", "Onshape", "Fusion", "Google Drive", "YouTube", "Figma", "Overleaf"].map((x) => (
                  <span key={x} className={cn("rounded-full border px-2 py-0.5 text-[11px]", source && source.label.startsWith(x.split(" ")[0]) ? "border-transparent bg-text text-surface" : "border-line text-muted")}>{x}</span>
                ))}
              </div>
              {importMsg && <p role="alert" className="mt-2 text-xs text-danger">{importMsg}</p>}
            </div>
          )}
          {linked && <p className="text-xs text-ok">Linked from {linked.label}{linked.tool ? `, and ${linked.tool} added to what you built it with` : ""}. Add the title and summary.</p>}
          {imported && (
            <div className="text-xs text-muted">
              <p className="text-ok">Filled in from GitHub. Check each step, then add it.</p>
              {imported.milestones.length > 0 && <p className="mt-1">After saving, add these as milestones for your club to verify: {imported.milestones.map((m) => `${m.title} (${m.date})`).join(", ")}.</p>}
            </div>
          )}
          {club && !project && <p className="-mt-1 text-sm text-muted">{club.isClass ? "It's part of the class: your professor sees it and verifies its milestones, by class and term. It starts private. Add your group from the project page once it's saved." : <>It belongs to the club: every owner and admin can edit it and manage its team. Add teammates from the project page once it&apos;s saved.</>}</p>}
          <div hidden={stepped && start === "torch"} className="flex flex-col gap-4">
            <Field label="Title"><input name="title" defaultValue={project?.title} maxLength={120} placeholder={stepped ? "Wheelchair stair-climber" : undefined} className={inputCls} required /></Field>
            <Field label="Summary" hint="Everyone sees this, even when the project is private."><textarea name="summary" defaultValue={project?.summary} onChange={(e) => setSummaryText(e.target.value)} maxLength={600} rows={3} placeholder={stepped ? "What it does and why, in a sentence or two." : undefined} className={cn(inputCls, "h-auto resize-none py-3")} required /></Field>
          </div>
        </div>

        {/* 2. Where does it stand? */}
        <div ref={(el) => { stepBoxes.current[1] = el; }} hidden={!shown(1)} className={cn("flex flex-col gap-4", stepped && "step-in")}>
          <div className="flex flex-wrap items-end gap-3">
            <div role="group" aria-label="Status" className="flex gap-1.5">
              {(["in_progress", "completed"] as const).map((s) => (
                <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} className="rounded-full border border-line px-3.5 py-1.5 text-sm text-muted transition aria-pressed:border-transparent aria-pressed:bg-text aria-pressed:text-surface">
                  {s === "completed" ? "Completed" : "In progress"}
                </button>
              ))}
            </div>
            {status === "completed" && <Field label="Year"><input name="year" inputMode="numeric" pattern="\d{4}" defaultValue={project?.year ?? ""} placeholder="2026" className={cn(inputCls, "w-28")} /></Field>}
          </div>
          <Field label={`Topics (${tags.length}/3)`}>
            <select value="" onChange={(e) => addTag(e.target.value)} className={inputCls} disabled={tags.length >= 3}>
              <option value="">{tags.length >= 3 ? "Up to 3 topics" : "Add a topic…"}</option>
              {options.map((t) => <option key={t} value={t} disabled={tags.includes(t)}>{t}</option>)}
            </select>
          </Field>
          {(tags.length > 0 || (stepped && tags.length < 3)) && (
            <div className="-mt-2 flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <button key={t} type="button" onClick={() => setTags(tags.filter((x) => x !== t))} className={cn(chipCls, "inline-flex items-center gap-1 border-transparent bg-text text-surface")} aria-label={`Remove ${t}`}>
                  #{t} <X className="size-3" />
                </button>
              ))}
              {stepped && tags.length < 3 && chips.map((t) => (
                <button key={t} type="button" onClick={() => addTag(t)} className={cn(chipCls, "inline-flex items-center gap-1 hover:text-text")} aria-label={`Add ${t}`}>
                  <Plus className="size-3" /> {t}
                </button>
              ))}
            </div>
          )}
          {stack && <StackPicker value={tools} onChange={setTools} text={`${summaryText}\n${details}`} />}
        </div>

        {/* 3. Show the work */}
        <div ref={(el) => { stepBoxes.current[2] = el; }} hidden={!shown(2)} className={cn("flex flex-col gap-4", stepped && "step-in")}>
          <Field label="Write-up" optional={stepped} hint="What you built, how, and what you learned."><textarea name="details" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={5000} rows={6} className={cn(inputCls, "h-auto resize-y py-3 leading-relaxed")} /></Field>
          {copilot && (
            <div className="-mt-2 flex flex-wrap items-center gap-2">
              {ai.busy ? (
                <button type="button" onClick={ai.stop} className="h-8 rounded-lg border border-line px-3 text-xs">Stop</button>
              ) : (
                <button type="button" onClick={writeUp} className="bg-text inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-surface"><Sparkles className="size-3.5" /> {details.trim() ? "Polish it with Torch" : "Write it with Torch"} · {emberCreditCost("writeup")}</button>
              )}
              <span className="text-xs text-faint">Uses your title, summary and notes. Check every fact before saving.</span>
              {ai.error && <p role="alert" className="w-full text-xs text-danger">{ai.error}</p>}
            </div>
          )}
          <Field label="Link" optional={stepped}><input name="link" type="url" defaultValue={project?.link ?? ""} placeholder="https://github.com/…" maxLength={300} className={inputCls} /></Field>
          {specsOn && <SpecsEditor initial={project?.specs ?? []} />}
          <label className="flex items-start gap-3 rounded-2xl border border-line p-4 text-sm">
            <input type="checkbox" name="private" defaultChecked={project ? project.private : !!club?.isClass} className="mt-0.5 size-4 accent-[var(--text)]" />
            <span><span className="font-medium">Keep the write-up and link private</span><span className="block text-faint">Others see only the card.</span></span>
          </label>
        </div>

        {state.message && !state.ok && <p role="alert" className="text-sm text-danger">{state.message}</p>}
        {stepped && start === "torch" ? (
          <div className="flex justify-end"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button></div>
        ) : stepped ? (
          <div className="flex items-center gap-2">
            {step > 0 ? <Button type="button" variant="ghost" onClick={() => goTo(prevStep(step))}>Back</Button> : <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>}
            <div className="ml-auto flex gap-2">
              {step < LAST_STEP ? (
                <>
                  <Button type="submit" variant="ghost" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Add project</Button>
                  <Button type="button" onClick={next}>Next</Button>
                </>
              ) : (
                <Button type="submit" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Add project</Button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Save</Button>
          </div>
        )}
      </form>
    </dialog>
  );
}

// Specs: label/value rows for the numbers that matter ("Peak thrust: 2 kN"). Empty rows are dropped.
function SpecsEditor({ initial }: { initial: { label: string; value: string }[] }) {
  const [rows, setRows] = useState(initial.length ? initial : [{ label: "", value: "" }]);
  const set = (i: number, k: "label" | "value", v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium">Specs <span className="font-normal text-faint">(optional)</span></legend>
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          <input name="spec_label" value={r.label} onChange={(e) => set(i, "label", e.target.value)} maxLength={40} placeholder={i === 0 ? "e.g. Peak thrust" : "Name"} aria-label={`Spec ${i + 1} name`} className={cn(inputCls, "w-2/5")} />
          <input name="spec_value" value={r.value} onChange={(e) => set(i, "value", e.target.value)} maxLength={80} placeholder={i === 0 ? "e.g. 2 kN" : "Value"} aria-label={`Spec ${i + 1} value`} className={cn(inputCls, "flex-1")} />
          <button type="button" onClick={() => setRows((x) => (x.length > 1 ? x.filter((_, j) => j !== i) : [{ label: "", value: "" }]))} aria-label={`Remove spec ${i + 1}`} className="grid size-9 shrink-0 place-items-center rounded-full text-faint hover:bg-hover hover:text-text"><X className="size-4" /></button>
        </div>
      ))}
      {rows.length < 16 && <button type="button" onClick={() => setRows((x) => [...x, { label: "", value: "" }])} className="self-start rounded-full px-1 text-sm text-text-2 hover:text-text">+ Add a spec</button>}
    </fieldset>
  );
}
