"use client";
import { ArrowLeft, ArrowRight, Check, Flag, Hourglass, Loader2, Mail, PenLine, Users } from "lucide-react";
import { Gem } from "@/components/app/gem";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { ProofPicker } from "@/components/projects/proof-picker";
import { inputCls } from "@/components/ui";
import { DISMISS_PREFIX } from "@/lib/dismiss";
import { cn } from "@/lib/forge";
import { guessField } from "@/lib/front-door";
import { starterMilestones, type FirstSessionStep } from "@/lib/first-session";
import { LINKEDIN_PLACEHOLDER, LINKEDIN_PRIVATE, LINKEDIN_WHY } from "@/lib/linkedin";
import { addMilestone, addMilestoneEvidence, saveMilestoneDraft } from "@/lib/milestones";
import { requestVouch } from "@/lib/vouches";
import { RELATIONSHIPS } from "@/lib/vouch-email";
import { FirstBuild } from "./first-build";

// A new member's first session on Home (Linear BRA-34): one card in the log box's place that ends with
// a project, its first milestone with proof, and an ask for someone who saw it to sign. One sentence
// starts the build (first-build.tsx); then what happened and its proof; then "Who saw this?" with the
// email typed right there. Every step can be skipped, and nothing is saved or sent until the member
// taps the button that says so: people sign, and nothing here drafts for them except starter titles
// they can tap and edit. Which step shows comes from the server (lib/first-session.ts firstSessionStep).
// Until there's a project the card is the log box; after that it sits above `children` (the composer),
// which is always there, and once an ask has gone out the card goes.

type Club = { id: string; name: string };
type Done = { kind: "asked" | "club" | "draft"; to: string; title: string; project: { id: string; title: string } };
// "Skip for now": a cookie, like the checklist's (components/app/dismiss.tsx), so the server leaves the card out.
const skipCard = () => { document.cookie = `${DISMISS_PREFIX}first-session=1; path=/; max-age=31536000; samesite=lax`; };

const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
// The day in the member's own time zone, read in the browser only (the server's would be UTC).
const noStore = () => () => {};
const isEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s.trim());
const relLabel = (label: string) => label.replace(/^(a|their lab's) /, (m) => (m === "their lab's " ? "my lab's " : "my "));

export function FirstSession({ state, first, chapter, student, field, clubs, askLinkedin, children }: {
  state: FirstSessionStep | null; first: string; chapter?: string | null; student: boolean; field?: string | null; clubs: Club[]; askLinkedin: boolean; children: React.ReactNode;
}) {
  const [post, setPost] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const router = useRouter();
  // Before there's a project, starting one is the box (with posting a tap away). Once there is one, the
  // log box is always there under the card: a member with a project must be able to post an update and
  // share it with a club whatever step they're on (c-messages-projects.cjs).
  const building = !done && !post && state?.step === "build";
  let card: React.ReactNode = null;
  // "Ask later" means later: a saved draft doesn't bring the ask straight back (the checklist keeps the step).
  if (done) card = <Finished done={done} onClose={() => { if (done.kind === "draft") skipCard(); setDone(null); router.refresh(); }} />;
  else if (building) card = (
    <div>
      <FirstBuild first={first} chapter={chapter} student={student} header={<Steps at={0} />} />
      <button type="button" onClick={() => setPost(true)} className="mt-2 px-1 text-xs text-muted underline-offset-4 transition hover:text-text hover:underline">Post an update instead</button>
    </div>
  );
  else if (state && state.step !== "build") card = <Flow key={state.step === "ask" ? state.milestone.id : state.project.id} state={state} student={student} field={field} clubs={clubs} askLinkedin={askLinkedin} onDone={setDone} />;
  // The composer keeps its place in the tree, so what's typed in it survives the card changing step.
  return (
    <div className="flex flex-col gap-3">
      {card}
      {building ? null : children}
    </div>
  );
}

// Where they are in the three steps, as a quiet line (ink, not proof's green: nothing is signed yet).
function Steps({ at }: { at: 0 | 1 | 2 }) {
  return (
    <ol aria-label="Your first build, in three steps" className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[12px] text-muted">
      {["Your build", "First milestone", "Who saw it"].map((label, i) => (
        <li key={label} aria-current={i === at ? "step" : undefined} className="flex items-center gap-1.5">
          {i > 0 && <span aria-hidden="true" className="hidden h-px w-5 bg-[var(--border-strong)] sm:block" />}
          {/* Premium pass (BRA-44): done steps on an ink tile, this step lit, the rest a quiet well. */}
          <span aria-hidden="true" className={cn("grid size-5 place-items-center rounded-full text-[10px] font-semibold", i < at ? "nav-gem-on" : i === at ? "nav-gem text-text" : "week-off text-faint")}>
            {i < at ? <Check className="size-2.5" /> : i + 1}
          </span>
          <span className={cn(i === at && "font-medium text-text")}>{label}{i < at && <span className="sr-only"> (done)</span>}</span>
        </li>
      ))}
    </ol>
  );
}

const btn = "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-text px-4 text-[13px] font-medium text-surface transition hover:opacity-90 active:scale-[0.98] disabled:opacity-40 motion-reduce:active:scale-100";
const quiet = "inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-muted transition hover:bg-hover hover:text-text disabled:opacity-40";

function Flow({ state, student, field, clubs, askLinkedin, onDone }: {
  state: Exclude<FirstSessionStep, { step: "build" }>; student: boolean; field?: string | null; clubs: Club[]; askLinkedin: boolean; onDone: (d: Done) => void;
}) {
  const router = useRouter();
  const draft = state.step === "ask" ? state.milestone : null;
  const project = state.project;
  const [screen, setScreen] = useState<"what" | "who">(draft ? "who" : "what");
  const [title, setTitle] = useState(draft?.title ?? "");
  const [links, setLinks] = useState<string[]>([]);
  const localDay = useSyncExternalStore(noStore, today, () => "");
  const [picked, setAchievedOn] = useState("");
  const achievedOn = picked || localDay || today();
  // A draft is asked by email (a club ask starts with a new milestone, in the club's own queue).
  const [signer, setSigner] = useState<"email" | "club">("email");
  const [email, setEmail] = useState("");
  const [relationship, setRelationship] = useState(student ? "professor" : "manager");
  const [clubId, setClubId] = useState(clubs[0]?.id ?? "");
  const [linkedin, setLinkedin] = useState("");
  const [needLinkedin, setNeedLinkedin] = useState(askLinkedin);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const proofField = guessField(project.title) ?? field;
  const needProof = !draft || !draft.hasProof;
  const proof = links[0] ?? "";
  const club = clubs.find((c) => c.id === clubId);
  const canClub = !draft && clubs.length > 0;

  const skip = () => { skipCard(); start(() => router.refresh()); };

  function saveDraft(evidence: string) {
    setError("");
    start(async () => {
      const r = await saveMilestoneDraft({ projectId: project.id, title, evidence, achievedOn });
      if (r.ok) onDone({ kind: "draft", to: "", title: title.trim(), project });
      else setError(r.message);
    });
  }

  function ask() {
    setError("");
    if (needProof && !proof) return setError("Add a link to your proof first: it's what they look at before signing.");
    if (signer === "email" && !isEmail(email)) return setError("Enter the email of the person who saw it.");
    if (signer === "club" && !club) return setError("Pick the club that saw it.");
    start(async () => {
      if (draft) {
        if (needProof) {
          const added = await addMilestoneEvidence(draft.id, proof);
          if (!added.ok) return setError(added.message);
        }
        const r = await requestVouch(draft.id, email.trim(), relationship, false, needLinkedin ? linkedin : undefined);
        if (r.linkedin) setNeedLinkedin(true);
        if (!r.ok) return setError(r.message);
        return onDone({ kind: "asked", to: email.trim(), title: draft.title, project });
      }
      const form = new FormData();
      form.set("projectId", project.id);
      form.set("verifyBy", signer === "club" ? "club" : "vouch");
      form.set("communityId", signer === "club" ? clubId : "");
      form.set("vouchEmail", signer === "email" ? email.trim() : "");
      form.set("vouchRelationship", signer === "email" ? relationship : "");
      form.set("title", title.trim());
      form.set("detail", "");
      form.set("evidence", proof);
      form.set("achievedOn", achievedOn);
      form.set("showOnProfile", "on");
      if (signer === "email" && needLinkedin) form.set("linkedin", linkedin);
      const r = await addMilestone({ ok: false, message: "" }, form);
      if (r.linkedin) setNeedLinkedin(true);
      if (!r.ok) return setError(r.message);
      onDone({ kind: signer === "club" ? "club" : "asked", to: signer === "club" ? club?.name ?? "the club" : email.trim(), title: title.trim(), project });
    });
  }

  const errorLine = error && <p role="alert" className="mt-3 px-1 text-sm text-danger">{error}</p>;

  if (screen === "what") {
    const ready = title.trim().length > 0 && !!proof;
    return (
      <section aria-label="Your first milestone" className="glass-card rounded-2xl p-3 sm:p-4">
        <Steps at={1} />
        <form onSubmit={(e) => { e.preventDefault(); if (ready) { setError(""); setScreen("who"); } else setError(title.trim() ? "Add a link to your proof, or save it as a draft." : "Say what happened, in a few words."); }} className="flex flex-col gap-4 px-1">
          <div className="flex items-start gap-3">
            <Gem tone="brand" className="mt-0.5"><Flag /></Gem>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold tracking-tight">What&apos;s done so far on {project.title ? <span className="break-words">{project.title}</span> : "your build"}?</h2>
              <p className="mt-0.5 text-[13px] text-muted">Something small that already happened counts. It becomes the first milestone on your record.</p>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="first-milestone" className="text-sm font-medium text-text-2">What happened</label>
            <input id="first-milestone" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoComplete="off" placeholder="e.g. First prototype built" className={inputCls} />
            <div role="group" aria-label="Starter milestones" className="flex flex-wrap gap-1.5">
              {starterMilestones(project.title, field, student).map((s) => (
                <button key={s} type="button" onClick={() => setTitle(s)} aria-pressed={title === s}
                  className="h-8 rounded-lg border border-line px-3 text-[12px] text-text-2 transition hover:border-line-strong hover:text-text aria-pressed:border-text aria-pressed:text-text">{s}</button>
              ))}
            </div>
          </div>
          <ProofPicker field={proofField} label="Proof" name="firstProof" max={1} initial={links} onLinks={setLinks}
            hint="A link the person signing can open: a photo, video, doc, slides or repo." />
          <label className="flex flex-wrap items-center gap-2 text-sm text-text-2">
            When it happened
            <input type="date" value={picked || localDay} max={localDay || undefined} onChange={(e) => setAchievedOn(e.target.value)} className={cn(inputCls, "h-9 w-auto sm:h-9")} />
          </label>
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <button type="submit" disabled={pending || !title.trim()} className={btn}>Next: who saw it <ArrowRight className="size-3.5" /></button>
            {title.trim() && !proof && <button type="button" onClick={() => saveDraft("")} disabled={pending} className={quiet}>No proof yet? Save it as a draft</button>}
            <button type="button" onClick={skip} disabled={pending} className={cn(quiet, "ml-auto")}>Skip for now</button>
          </div>
        </form>
        {errorLine}
      </section>
    );
  }

  const sendLabel = signer === "club" ? `Send to ${club?.name ?? "the club"}` : isEmail(email) ? `Ask ${email.trim()} to sign` : "Ask them to sign";
  return (
    <section aria-label="Ask someone to sign" className="glass-card rounded-2xl p-3 sm:p-4">
      <Steps at={2} />
      <form onSubmit={(e) => { e.preventDefault(); ask(); }} className="flex flex-col gap-4 px-1">
        <div className="flex items-start gap-3">
          <Gem tone="brand" className="mt-0.5"><PenLine /></Gem>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold tracking-tight">Who saw this? Ask them to sign</h2>
            <p className="mt-0.5 text-[13px] text-muted">A signature from someone who was there is what makes it count.</p>
          </div>
        </div>
        {/* What they'll be asked about, so the member sees exactly what goes out. */}
        <div className="rounded-lg border border-dashed border-line-strong px-3 py-2.5 text-sm">
          <p className="font-medium break-words">{title.trim() || draft?.title}</p>
          <p className="mt-0.5 truncate text-xs text-muted">{[project.title, proof ? hostOf(proof) : draft?.hasProof ? "Proof attached" : ""].filter(Boolean).join(" · ")}</p>
        </div>
        {draft && needProof && (
          <ProofPicker field={proofField} label="Proof" name="firstProof" max={1} initial={links} onLinks={setLinks}
            hint="They look at this before signing: a photo, video, doc, slides or repo they can open." />
        )}
        {canClub && (
          <div role="radiogroup" aria-label="Who to ask" className="flex flex-wrap gap-1.5">
            {([["email", student ? "A professor or mentor" : "A coworker or mentor", Mail], ["club", "My club", Users]] as const).map(([id, label, Icon]) => (
              <button key={id} type="button" role="radio" aria-checked={signer === id} onClick={() => { setError(""); setSigner(id); }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] text-text-2 transition hover:border-line-strong aria-checked:border-text aria-checked:text-text">
                <Icon className="size-3.5" /> {label}
              </button>
            ))}
          </div>
        )}
        {signer === "email" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_12rem]">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-text-2">
              Their email
              <input id="first-signer" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" placeholder={student ? "professor@university.edu" : "coworker@company.com"} className={inputCls} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-text-2">
              They are
              <select value={relationship} onChange={(e) => setRelationship(e.target.value)} className={inputCls}>
                {Object.entries(RELATIONSHIPS).map(([id, label]) => <option key={id} value={id}>{relLabel(label)}</option>)}
              </select>
            </label>
            {needLinkedin && (
              <label className="flex flex-col gap-1.5 text-sm font-medium text-text-2 sm:col-span-2">
                Your LinkedIn profile
                <input type="text" value={linkedin} onChange={(e) => setLinkedin(e.target.value)} inputMode="url" autoComplete="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={200} placeholder={LINKEDIN_PLACEHOLDER} className={inputCls} />
                <span className="text-xs font-normal text-faint">{LINKEDIN_WHY} {LINKEDIN_PRIVATE}</span>
              </label>
            )}
          </div>
        ) : (
          <div role="radiogroup" aria-label="Your club" className="flex flex-col gap-1.5">
            {clubs.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={clubId === c.id} onClick={() => setClubId(c.id)}
                className="flex h-10 items-center justify-between rounded-lg border border-line px-3 text-left text-sm transition hover:border-line-strong aria-checked:border-text">
                <span className="truncate">{c.name}</span>{clubId === c.id && <Check className="size-4 shrink-0" />}
              </button>
            ))}
          </div>
        )}
        <p className="text-xs text-muted">{signer === "club"
          ? "Its officers see it with your proof and verify it. Nothing is sent until you tap the button."
          : "We email them once, with your proof. They sign in a minute, no account needed. Nothing is sent until you tap the button."}</p>
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <button type="submit" disabled={pending} className={btn}>{pending && <Loader2 className="size-3.5 animate-spin" />} {sendLabel}</button>
          {!draft && <button type="button" onClick={() => { setError(""); setScreen("what"); }} disabled={pending} className={quiet}><ArrowLeft className="size-3.5" /> Back</button>}
          {draft
            ? <button type="button" onClick={skip} disabled={pending} className={cn(quiet, "ml-auto")}>Skip for now</button>
            : <button type="button" onClick={() => saveDraft(proof)} disabled={pending} className={cn(quiet, "ml-auto")}>Save it and ask later</button>}
        </div>
      </form>
      {errorLine}
    </section>
  );
}

const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

// What just happened, in the same words as the button (docs/design/app.md, Writing). Waiting is dashed.
function Finished({ done, onClose }: { done: Done; onClose: () => void }) {
  const head = done.kind === "asked" ? `Asked ${done.to} to sign` : done.kind === "club" ? `Sent to ${done.to}` : "Saved as a draft";
  const body = done.kind === "draft"
    ? "It's on your project, not sent to anyone. Ask someone who saw it from the project when you're ready."
    : done.kind === "club" ? "Its officers will verify it. We'll tell you when they do." : "We emailed them your proof. We'll tell you when they answer.";
  return (
    <section aria-label="Your first milestone" role="status" className="glass-card rounded-2xl p-3 sm:p-4">
      <div className="flex items-start gap-3 px-1">
        {/* Waiting is dashed amber (sent, not signed yet); a draft is neutral. */}
        {done.kind === "draft" ? <Gem className="mt-0.5"><Check /></Gem> : <Gem tone="wait" className="mt-0.5"><Hourglass /></Gem>}
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold tracking-tight">{head}</p>
          <p className="mt-0.5 text-[13px] text-text-2 break-words">&ldquo;{done.title}&rdquo;{done.project.title ? ` · ${done.project.title}` : ""}</p>
          <p className="mt-1 text-[13px] text-muted">{body}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Link href={`/projects/${done.project.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] transition hover:border-line-strong">Open the project <ArrowRight className="size-3.5" /></Link>
            <button type="button" onClick={onClose} className={quiet}>Done</button>
          </div>
        </div>
      </div>
    </section>
  );
}
