"use client";
import { said } from "@/lib/torch/say";
import { AlertTriangle, FileText, Image as ImageIcon, Link2, Loader2, Lock, Trash2, Type, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { TorchMark } from "@/components/work/torch-mark";
import { cn } from "@/lib/forge";
import {
  torchAddArtifact, torchAnswer, torchBegin, torchConsent, torchKeep, torchRemoveArtifact, torchResolveLeak, torchSubmit, torchUploadUrl, type View, type Who,
} from "@/lib/torch/actions";
import type { Result as Verdict } from "@/lib/torch/rules";
import { WAYS, type Way } from "@/lib/torch/start";
import { GoalStep } from "./goal-step";
import "./stage/stage.css";
import { Seam, type Joint } from "./seam";
import { ReceiptCard } from "./views";

// A Torch interview, start to finish (Linear BRA-162, BRA-163), for an invited candidate's link and a
// member's own interview alike. One thing on the screen at a time: say what you built, tell Torch about
// it, answer three questions, get the card. Every step can be left and picked up again. Beside it stands
// the bench (brief.css): who's asking, and a seam that joins as they answer. On a phone it sits on top.

const field = "ti-in mt-1.5";
const STEPS = ["Start", "Share", "Answer", "Done"];
type Result = { ok: boolean; message?: string } & Partial<{ view: View }>;
type Run = (what: string, fn: () => Promise<Result>) => void;

export function Interview({ who, initial }: { who: Who; initial: View }) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [pending, start] = useTransition();
  const run: Run = (what, fn) =>
    start(async () => {
      setError(""); setBusy(what);
      try {
        const r = await fn();
        if (r.view) setV(r.view);
        if (!r.ok) setError(r.message ?? "Something went wrong. Try again.");
      } catch {
        // Offline, or the server went away mid-step. What was saved is still saved.
        setError("We lost the connection. Your work is saved, so try that again.");
      } finally { setBusy(""); }
    });
  const step = !v.consented ? 0 : v.state === "sent" ? 1 : v.state === "started" ? 2 : 3;

  return (
    <section className="ti ti-room" data-step={STEPS[step].toLowerCase()} data-lit={pending || undefined}>
      <div className="ti-grid">
      <Side v={v} step={step} live={pending} />
      <div className="lift ti-page">
      <p className="text-[max(12px,0.8438rem)] text-muted" data-testid="step-label">{step < 3 ? `Step ${step + 1} of 3` : "Done"}</p>
      {step === 0 && <Start v={v} busy={busy === "agree"} disabled={pending} onStart={(t, d) => run("agree", () => torchConsent(who, t, d))} />}
      {step === 1 && <Share v={v} who={who} busy={busy} disabled={pending} run={run} />}
      {step === 2 && <Chat v={v} busy={busy} disabled={pending} onBegin={() => run("begin", () => torchBegin(who))} onAnswer={(t) => run("answer", () => torchAnswer(who, t))} onSend={() => run("send", () => torchSubmit(who))} />}
      {step === 3 && <Done v={v} who={who} own={"id" in who} onCheck={() => run("send", () => torchSubmit(who))} />}
      {error && <p role="alert" className="mt-4 flex items-start gap-2 text-sm text-danger"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{error}</p>}
      </div>
      </div>
    </section>
  );
}

/** How many of the three questions are behind them. */
function answered(v: View): number {
  if (v.state === "submitted" || v.state === "reported") return 3;
  const last = v.turns[v.turns.length - 1], asked = v.turns.filter((t) => t.kind === "question").length;
  return !last ? 0 : last.kind === "closing" ? 3 : last.speaker === "person" ? asked : Math.max(0, asked - 1);
}

function Side({ v, step, live }: { v: View; step: number; live: boolean }) {
  const n = answered(v);
  const joints = [0, 1, 2].map((i): Joint => ({ label: `Question ${i + 1}`, state: i < n ? "joined" : step === 2 && i === n ? "now" : "waiting", note: i < n ? "Answered" : step === 2 && i === n ? "Now" : "To come" }));
  return (
    <div className="ti-side">
      <div className="ti-side-in">
        <p className="ts-who"><TorchMark size={26} live={live} /> <span><b>Torch</b>{v.role_title ? `, for ${v.role_title}` : v.company ? "" : ", your agent"}</span></p>
        <div>
          <h1 className="ts-h" data-long>{step === 3 ? (v.company ? `${v.company} will come prepared.` : "Your work, in your words.") : v.company ? `${v.company} wants to hear about your work.` : "Walk me through it."}</h1>
          <p className="ts-p">{step === 3 ? (v.company ? "Their engineer reads this before you meet, so you can skip the basics and talk about the work." : v.result === "not_judged" ? "Someone at Brazework reads this one before you can send it. You can keep going in the meantime." : "Send the card to any company, and turn the link off whenever you like.") : v.company ? "Tell Torch about one thing you built and answer three questions. Their engineer reads it first, so your interview starts with what you actually did." : <><b>{v.title}</b>. Show me some of it, answer three questions, and keep a card of what you explained.</>}</p>
        </div>
        <ul className="ti-facts" data-wide hidden={step === 3}>
          <li>{v.company ? `${v.company} sees nothing you share or write until you press Send.` : "Only you see it until you share it."}</li>
          <li>Torch never scores or rejects anyone.</li>
        </ul>
        <div className="mt-auto"><Seam joints={joints} label="Your progress" className="is-progress" /></div>
      </div>
    </div>
  );
}

function Start({ v, busy, disabled, onStart }: { v: View; busy: boolean; disabled: boolean; onStart: (title: string, described: boolean) => void }) {
  const [title, setTitle] = useState(v.title);
  const [described, setDescribed] = useState(v.described_only);
  const [way, setWay] = useState<Way | null>(null);
  const [stuck, setStuck] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const pick = (w: Way) => { setWay(w); setStuck(false); box.current?.focus(); };
  return (
    <form className="mt-5" onSubmit={(e) => { e.preventDefault(); onStart(title, described); }}>
      <h2><label className="torch-h block" htmlFor="ti-title">{way?.q ?? "What did you build, fix or figure out?"}</label></h2>
      <p className="mt-2 mb-4 text-[0.9375rem] leading-relaxed text-text-2">{way ? `${way.hint} A few words is enough here.` : "Pick one thing. A work problem, a class project, a repair or lab work all count."}{v.company ? ` Use any tool you like to write it, but pick something you really worked on. ${v.company} will ask about it live.` : ""}</p>
      <input id="ti-title" ref={box} required minLength={2} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={way?.eg ?? "Motor mount bracket for our rover"} className={field} />
      <details className="ti-stuck" open={stuck} onToggle={(e) => setStuck(e.currentTarget.open)}>
        <summary>{way ? "Try another question" : "Can\u2019t think of one?"}</summary>
        <p>It doesn&apos;t have to be finished or impressive. Small and real is better than big and vague. Try one of these:</p>
        <ul>
          {WAYS.filter((w) => w !== way).map((w) => <li key={w.id}><button type="button" onClick={() => pick(w)}><b>{w.q}</b><small>{w.hint}</small></button></li>)}
        </ul>
        <p>Nothing yet? That&apos;s fine. Come back when you&apos;ve made or fixed something.{v.until ? ` This page is here for you until ${v.until}.` : ""}</p>
      </details>
      <label className="mt-3 flex cursor-pointer items-center gap-2.5 py-1 text-sm text-text-2">
        <input type="checkbox" checked={described} onChange={(e) => setDescribed(e.target.checked)} className="size-4 accent-[var(--accent)]" />
        This work is confidential
      </label>
      {described && <p className="mt-1 text-sm text-muted">Describe it without the private parts. Torch checks for code, links and part numbers before you start, and your card says &ldquo;described, not uploaded&rdquo;.</p>}
      <Button type="submit" size="lg" className="mt-5 w-full" disabled={disabled || title.trim().length < 2}>{busy ? <Loader2 className="size-4 animate-spin" /> : null} Agree and start</Button>
      <p className="mt-3 text-[max(12px,0.8125rem)] leading-relaxed text-muted">
        Torch is AI and reads only what you share here. {v.company ? `Until you press Send, ${v.company} sees only whether you've opened or started this. Then it gets your answers and Torch's notes on what you shared, not the files themselves. A link you add may show in those notes. ` : "Only you see it until you share it. "}Torch never scores or rejects anyone.
      </p>
    </form>
  );
}

const PROMPTS = [
  { q: "What was the problem?", eg: "The motor bracket on our robot arm kept cracking." },
  { q: "What did you do about it?", eg: "Moved a bolt hole away from the bend, instead of using thicker plate." },
  { q: "What happened?", eg: "It ran 2,000 lifts without a crack. The old one lasted about 200." },
];
const ACCEPT = "image/*,.pdf,.txt,.md,.csv,.json,.py,.js,.ts,.c,.cpp,.h,.ino,.m,.ipynb,.step,.stp,.stl,.dxf";

/** One file, straight to storage. Photos are made smaller first, which also takes out where they were taken. */
export async function sendFile(who: Who, given: File): Promise<Result & { flagged?: boolean }> {
  const [{ shrink }, { getBrowserClient }, { pictureOf }] = await Promise.all([import("@/lib/upload"), import("@/lib/supabase/client"), import("@/lib/torch/eyes")]);
  // A 3D model or a video goes as a picture of it, which Torch can look at (lib/torch/eyes.ts).
  const file = (await pictureOf(given)) ?? given;
  let body: Blob = file, name = file.name, type = file.type || "application/octet-stream";
  if (type.startsWith("image/") && type !== "image/svg+xml") {
    try { const p = await shrink(file, 2000); body = p.blob; type = p.blob.type || p.type; name = `${name.replace(/\.[^.]+$/, "")}.${type.split("/")[1]}`; } catch { /* a kind this browser can't open: send it as it is */ }
  }
  const to = await torchUploadUrl(who, name, body.size);
  if (!to.ok) return to;
  const { error } = await getBrowserClient().storage.from("project-files").uploadToSignedUrl(to.path, to.token, body, { contentType: type });
  if (error) return { ok: false, message: `We couldn't upload ${file.name}. Try again.` };
  const fd = new FormData(); fd.set("kind", "file"); fd.set("path", to.path);
  return torchAddArtifact(who, fd);
}
const names = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0]);
const hasWords = (v: View) => v.artifacts.some((a) => a.kind === "description" || (a.kind === "milestone" && a.label.length >= 40));

function Share({ v, who, busy, disabled, run }: { v: View; who: Who; busy: string; disabled: boolean; run: Run }) {
  const drafts = [useDraft(`${v.id}-problem`), useDraft(`${v.id}-did`), useDraft(`${v.id}-happened`)];
  const text = drafts.map(([t]) => t.trim()).filter(Boolean).join("\n\n");
  const [link, setLink] = useState(false);
  const [over, setOver] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const told = hasWords(v);
  const seen = v.artifacts.some((a) => a.reads && a.kind !== "description" && a.kind !== "milestone"); // something Torch can look at
  const enough = told || (seen ? text.length === 0 || text.length >= 40 : text.length >= 40);
  const open = v.artifacts.some((a) => a.leaks.some((l) => l.level === "block") && a.decision === "none");
  const flagged = v.artifacts.some((a) => a.leaks.length > 0 && a.decision === "none");
  const add = (kind: string, fd: FormData) => { fd.set("kind", kind); return torchAddArtifact(who, fd); };
  const addFiles = (list: FileList | null) => {
    const files = [...(list ?? [])];
    if (files.length) run("add", async () => {
      let last: Result = { ok: true };
      for (const f of files) { const r = await sendFile(who, f); last = { ...r, view: r.view ?? last.view }; if (!r.ok) break; }
      return last;
    });
  };
  // One button: save what they wrote, then start, unless there's private info to look at first.
  const go = () => run("begin", async () => {
    if (told || !text) return torchBegin(who);
    const fd = new FormData(); fd.set("body", text);
    const r = await add("description", fd);
    if (!r.ok) return r;
    drafts.forEach(([, set]) => set(""));
    return r.flagged ? r : { ...r, ...(await torchBegin(who)) };
  });
  return (
    <div className="mt-6">
      <h2 className="torch-h">{open ? "One thing to take out first." : told ? "Ready when you are." : v.described_only ? "Tell Torch about it." : "Show Torch, or tell it."}</h2>
      <p className="mt-1.5 text-[0.9375rem] text-muted">{open ? "Torch won't read it, and nobody gets it, until this is gone." : told ? "Torch will read this and ask three questions about it." : v.described_only ? "A sentence or two for each. Plain words, no files needed." : "A photo, a report or a drawing is enough. So are a few sentences."}</p>
      {!v.described_only && (
        <label className="ti-drop mt-4" data-over={over || undefined} data-busy={busy === "add" || undefined}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); if (!disabled) addFiles(e.dataTransfer.files); }}>
          <input type="file" multiple accept={ACCEPT} disabled={disabled} className="sr-only" aria-label="Add photos or files" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          <span className="ti-drop-i" aria-hidden="true">{busy === "add" ? <Loader2 className="size-5 animate-spin" /> : <Upload className="size-5" />}</span>
          <span><b>{busy === "add" ? "Adding it…" : v.artifacts.length ? "Add another" : "Add photos or files"}</b><small>Torch looks at photos, PDFs, code and data.</small></span>
        </label>
      )}
      {v.artifacts.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2" aria-label="What you've shared">
          {v.artifacts.map((a) => <Shared key={a.id} a={a} who={who} disabled={disabled} run={run} />)}
        </ul>
      )}
      {!told && (
        <details className="ti-words" open={!seen || text.length > 0 || undefined} key={seen ? "seen" : "none"}>
          <summary>{seen ? "Add a few words (optional)" : v.described_only ? "In your words" : "Or tell it in a few sentences"}</summary>
          <div className="mt-3 flex flex-col gap-4">
            {PROMPTS.map((p, i) => (
              <label key={p.q} className="block text-[0.9375rem] font-medium">{p.q}
                <textarea value={drafts[i][0]} onChange={(e) => drafts[i][1](e.target.value)} maxLength={2600} rows={2} placeholder={p.eg} className={cn(field, "min-h-[4.6rem] font-normal")} />
              </label>
            ))}
          </div>
          {text.length > 0 && text.length < 40 && <p className="mt-2 text-[max(12px,0.8125rem)] text-muted">A little more: a sentence or two.</p>}
        </details>
      )}
      {v.mine.length > 0 && !told && (
        <details className="ti-words">
          <summary>Use something from your Brazework</summary>
          <ul className="mt-3 flex flex-col gap-2">
            {v.mine.map((m) => (
              <li key={m.id}><button type="button" disabled={disabled} onClick={() => { const fd = new FormData(); fd.set("id", m.id); run(m.id, () => add("milestone", fd)); }} className="flex w-full items-center gap-3 rounded-2xl border border-line px-4 py-3 text-left text-[0.9375rem] transition hover:border-line-strong hover:bg-hover">
                <span className="min-w-0 flex-1 truncate">{m.title}</span>{busy === m.id ? <Loader2 className="size-4 animate-spin" /> : <span className="text-[max(12px,0.8125rem)] text-muted">Use this</span>}
              </button></li>
            ))}
          </ul>
        </details>
      )}
      {!v.described_only && (link ? (
        <form ref={form} className="mt-3" action={(fd) => run("link", async () => { const r = await add("link", fd); if (r.ok) { form.current?.reset(); setLink(false); } return r; })}>
          <input name="url" type="url" required pattern="https://.*" placeholder="https://…" aria-label="Link" className={field} />
          <p className="mt-1.5 text-[max(12px,0.8125rem)] text-muted">Torch reads public GitHub projects. It can&apos;t open other links, so say what matters in your own words.</p>
          <div className="mt-2 flex gap-2">
            <Button type="submit" variant="outline" disabled={disabled}>{busy === "link" ? <><Loader2 className="size-4 animate-spin" /> Reading it…</> : "Add it"}</Button>
            <Button type="button" variant="ghost" onClick={() => setLink(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setLink(true)} className="mt-3 inline-flex items-center gap-1.5 py-1 text-sm text-text-2 underline-offset-4 hover:underline"><Link2 className="size-4" aria-hidden="true" /> Add a link or a GitHub project</button>
      ))}
      <Button size="lg" className="mt-6 w-full" disabled={disabled || open || !enough} onClick={go}>
        {busy === "begin" ? <><Loader2 className="size-4 animate-spin" /> Torch is reading…</> : "Ask me three questions"}
      </Button>
      {flagged && <p className="mt-2 text-center text-[max(12px,0.8125rem)] text-muted">{open ? "Edit or remove what's marked above to continue." : "Check what's marked above. If it's fine to share, carry on."}</p>}
    </div>
  );
}

function Shared({ a, who, disabled, run }: { a: View["artifacts"][number]; who: Who; disabled: boolean; run: Run }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(a.text ?? a.label);
  const flagged = a.leaks.length > 0 && a.decision === "none";
  const blocking = a.leaks.some((l) => l.level === "block");
  const Icon = a.kind === "photo" ? ImageIcon : a.kind === "link" ? Link2 : a.kind === "file" ? FileText : Type;
  return (
    <li className={cn("rounded-2xl border p-3.5 text-sm", flagged ? "border-wait/50 bg-wait/5" : "border-line")} data-kind={a.kind}>
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
        <div className="min-w-0 flex-1 break-words text-text-2">
          <p>{a.label.length > 180 ? `${a.label.slice(0, 180)}…` : a.label}</p>
          {!flagged && (a.kind === "file" || a.kind === "photo") && <p className="mt-0.5 text-[max(12px,0.8125rem)] text-muted">{a.reads ? "Torch will look at this." : "Torch can't open this kind, so say what matters in your own words."}</p>}
          {!flagged && a.kind === "link" && <p className="mt-0.5 text-[max(12px,0.8125rem)] text-muted">{a.reads ? "Torch will read this project." : "Torch won't read this link, so say what matters in your own words."}</p>}
        </div>
        <button type="button" aria-label="Remove" disabled={disabled} onClick={() => run("rm", () => torchRemoveArtifact(who, a.id))} className="-m-2 p-2 text-faint transition hover:text-danger"><Trash2 className="size-4" /></button>
      </div>
      {flagged && (
        <div className="mt-2.5 border-t border-wait/30 pt-2.5">
          <p className="flex items-center gap-1.5 font-medium text-wait"><Lock className="size-3.5" aria-hidden="true" /> Possible private info</p>
          <ul className="mt-1.5 flex flex-col gap-1 text-[max(12px,0.8125rem)] text-text-2">
            {a.leaks.slice(0, 5).map((l, i) => <li key={i}><span className="font-mono">“{l.text}”</span>: {l.why}</li>)}
          </ul>
          {editing ? (
            <div className="mt-2">
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={8000} className={field} aria-label="Edit what you shared" />
              <Button className="mt-2" disabled={disabled} onClick={() => run("leak", () => torchResolveLeak(who, a.id, "edited", text))}>Save</Button>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {a.kind === "description" && <Button variant="outline" onClick={() => setEditing(true)}>Edit it</Button>}
              {!blocking && <Button variant="ghost" disabled={disabled} onClick={() => run("leak", () => torchResolveLeak(who, a.id, "kept"))}>It&apos;s cleared to share</Button>}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/** One question at a time. What came before is folded away, never lost. */
function Chat({ v, busy, disabled, onBegin, onAnswer, onSend }: { v: View; busy: string; disabled: boolean; onBegin: () => void; onAnswer: (t: string) => void; onSend: () => void }) {
  const last = v.turns[v.turns.length - 1];
  const asked = v.turns.filter((t) => t.kind === "question").length;
  const before = v.turns.filter((t) => t.kind !== "intro" && t.kind !== "closing" && !(t.speaker === "torch" && t.seq === last?.seq));
  const q = useRef<HTMLHeadingElement>(null);
  const seen = useRef(last?.seq);
  // Bring a new question to the person: into view, and read out by a screen reader.
  useEffect(() => { if (seen.current !== last?.seq) { seen.current = last?.seq; q.current?.focus(); } }, [last?.seq]);
  const history = before.length > 0 && (
    <details className="mt-6 border-t border-line pt-4 text-sm">
      <summary className="cursor-pointer text-muted">Your answers so far</summary>
      <ol className="mt-3 flex flex-col gap-3" aria-label="Your interview">
        {before.map((t) => <li key={t.seq} data-speaker={t.speaker} className={cn("leading-relaxed whitespace-pre-line", t.speaker === "torch" ? "font-medium" : "text-text-2")}>{t.body}</li>)}
      </ol>
    </details>
  );
  // A step that stopped halfway: nothing they wrote is lost, and one press picks it up.
  if (!last || last.speaker === "person") {
    return (
      <div className="mt-6">
        <h2 className="torch-h">{last ? "Your answer is saved." : "Torch is ready."}</h2>
        <Button size="lg" className="mt-5 w-full" disabled={disabled} onClick={last ? () => onAnswer(last.body) : onBegin}>{busy ? <><Loader2 className="size-4 animate-spin" /> One moment…</> : last ? "Next question" : "Start the questions"}</Button>
        {history}
      </div>
    );
  }
  if (last.kind === "closing") {
    return (
      <div className="mt-6">
        <h2 ref={q} tabIndex={-1} className="torch-h outline-none">That&apos;s all three.</h2>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-text-2">{v.company ? `Press Send and Torch makes your card. ${v.company} gets the card, your answers and Torch's notes on what you shared, to prepare their interview. Your files stay with Brazework. A link you added may show in the notes.` : "Torch will read your answers and make your card. Only you see it until you share it."}</p>
        <Button size="lg" className="mt-5 w-full" disabled={disabled} onClick={onSend}>{busy === "send" ? <><Loader2 className="size-4 animate-spin" /> Making your card…</> : v.company ? `Send to ${v.company}` : "Make my card"}</Button>
        {busy === "send" && <p role="status" className="mt-2 text-center text-[max(12px,0.8125rem)] text-muted">This can take up to a minute.</p>}
        {history}
      </div>
    );
  }
  return (
    <div className="mt-6">
      {asked === 1 && last.kind === "question" && (v.files.read.length > 0 || v.files.missed.length > 0) && (
        <p className="ti-read" data-testid="torch-read">{[
          v.files.read.length ? `Torch looked at ${names(v.files.read)}.` : "",
          v.files.missed.length ? `It couldn't open ${names(v.files.missed)}, so it went by the rest.` : "",
        ].filter(Boolean).join(" ").replace(/^It couldn/, "Torch couldn")}</p>
      )}
      <p className="text-[max(12px,0.8125rem)] text-muted">{last.kind === "follow_up" ? "One more on that" : `Question ${Math.max(asked, 1)} of 3`}</p>
      {said(last.body).heard && <p className="mb-2 text-[0.9375rem] text-text-2">{said(last.body).heard}</p>}
      <h2 ref={q} tabIndex={-1} className="ti-ask outline-none" data-testid="torch-question">{said(last.body).ask}</h2>
      <AnswerBox key={last.seq} draft={`${v.id}-${last.seq}`} busy={busy === "answer"} disabled={disabled} onAnswer={onAnswer} />
      {history}
    </div>
  );
}

function AnswerBox({ draft, busy, disabled, onAnswer }: { draft: string; busy: boolean; disabled: boolean; onAnswer: (t: string) => void }) {
  const [text, setText] = useDraft(draft);
  return (
    <form className="mt-4" onSubmit={(e) => { e.preventDefault(); onAnswer(text); }}>
      <label htmlFor="ti-answer" className="sr-only">Your answer</label>
      <textarea id="ti-answer" value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={4000} placeholder="What you saw, what you tried, and why." className={cn(field, "min-h-[8.5rem]")} />
      <Button type="submit" size="lg" className="mt-3 w-full" disabled={disabled || text.trim().length < 10}>{busy ? <><Loader2 className="size-4 animate-spin" /> Torch is reading…</> : "Next"}</Button>
      <p className="mt-2 text-center text-[max(12px,0.8125rem)] text-muted">Plain words are best. Not sure? Say what you do remember.</p>
    </form>
  );
}

const TO_YOU: Record<Verdict, string> = {
  holds_up: "You explained all of it, and it fits what you shared.",
  partly_confirmed: "You explained part of it well. Your card lists that part.",
  not_confirmed: "Torch couldn't get a clear enough answer to put on a card this time. That's about this one conversation, not about you.",
  not_judged: "Torch couldn't judge it this time, so a person at Brazework will read it.",
};

const list = (xs: string[]) => { const t = xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0]; return t.charAt(0).toUpperCase() + t.slice(1); };

/** The card is theirs to keep: into their account now, or waiting for it while they make one. */
function Keep({ v, who, goal }: { v: View; who: Who; goal: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"" | "new" | "have">("");
  const [error, setError] = useState("");
  const go = async (have: boolean) => {
    setBusy(have ? "have" : "new"); setError("");
    const r = await torchKeep(who, have).catch(() => null);
    if (r?.ok) return router.push(r.to);
    setError(r?.message ?? "We lost the connection. Try again."); setBusy("");
  };
  if (v.keep === "kept") return <Button size="lg" className="mt-6 w-full" onClick={() => go(true)}>{busy ? <Loader2 className="size-4 animate-spin" /> : null} Open it in your account</Button>;
  if (v.result === "not_confirmed") return (
    <section className="ti-keep" aria-labelledby="keep-h">
      <h3 id="keep-h">Try it with other work.</h3>
      <p>Show Torch something else you built, whenever you like. If you explain it clearly, you get a card you can send to any company. It&apos;s free.</p>
      <Button size="lg" href="/signup" className="ti-keep-go mt-4">Make a card</Button>
    </section>
  );
  if (v.keep !== "can") return <p className="mt-5 text-sm text-muted">This link keeps showing your card.</p>;
  return (
    <section className="ti-keep" aria-labelledby="keep-h">
      <h3 id="keep-h">Don&apos;t explain this twice.</h3>
      <p>Keep the card and send it to the next company yourself. It&apos;s already filled in, so there&apos;s nothing to type again.{goal ? " Your goal is saved with it, private to you." : ""}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button size="lg" disabled={!!busy} onClick={() => go(false)} className="ti-keep-go">{busy === "new" ? <Loader2 className="size-4 animate-spin" /> : null} Keep my card</Button>
        <button type="button" disabled={!!busy} onClick={() => go(true)} className="py-1 text-[0.9375rem] underline underline-offset-4">{busy === "have" ? "One moment…" : "I have an account"}</button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm">{error}</p>}
      <p className="mt-4 text-[max(12px,0.8125rem)]">Free. {v.company} isn&apos;t told, and this link keeps working either way.</p>
    </section>
  );
}

/** The card, the moment it's ready. */
function Done({ v, who, own, onCheck }: { v: View; who: Who; own: boolean; onCheck: () => void }) {
  const router = useRouter();
  const [goal, setGoal] = useState(!!v.goal?.now);
  const check = useRef(onCheck);
  useEffect(() => { check.current = onCheck; });
  // Closed the page while it was being made, or it was cut off: look again until it's there.
  useEffect(() => {
    if (v.result) return;
    const t = setInterval(() => check.current(), 6000);
    return () => clearInterval(t);
  }, [v.result]);
  if (!v.result || !v.receipt) {
    return (
      <div className="mt-8 text-center" role="status">
        <TorchMark size={52} live className="mx-auto block" />
        <h2 className="torch-h mt-4">Making your card.</h2>
        <p className="mt-2 text-[0.9375rem] text-text-2">Your answers are saved. You can close this page and come back to the same link.</p>
      </div>
    );
  }
  const card = v.result !== "not_confirmed"; // nothing explained clearly, so nothing to list
  return (
    <div className="mt-6" data-testid="torch-done">
      <h2 className="torch-h">{v.company ? `Sent to ${v.company}.` : v.result === "not_judged" ? "Your interview is saved." : card ? "Here's your card." : "No card this time."}</h2>
      <p className="mt-2 text-[0.9375rem] text-text-2">{TO_YOU[v.result]}{v.company && v.result !== "holds_up" && v.result !== "not_judged" ? ` ${v.company} can read all your answers, so expect ${card ? "a question about the rest" : "questions about it"}.` : ""}</p>
      {card && <div className="mt-6"><ReceiptCard receipt={v.receipt} result={v.result} bare /></div>}
      {v.company && v.areas.length > 0 && (
        <section className="well mt-5" aria-label="What may come up">
          <b>What may come up in your interview</b>
          <p>{list(v.areas)}. Think back to what you saw and tried. You don&apos;t need to prepare a speech.</p>
        </section>
      )}
      {v.gaps.length > 0 && (
        <details className="mt-5 text-sm">
          <summary className="cursor-pointer font-medium">What was still unclear</summary>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-text-2">{v.gaps.map((g) => <li key={g}>{g}</li>)}</ul>
          <p className="mt-2 text-muted">Only you see this. It isn&apos;t on the card you share.</p>
        </details>
      )}
      {v.goal && <GoalStep who={who} view={v.goal} result={v.result} company={v.company} title={v.title} onSaved={() => setGoal(true)} />}
      {own
        ? <div className="mt-6 flex flex-wrap gap-3">
          <Button size="lg" href="/feed" className="flex-1">What&apos;s next</Button>
          <Button size="lg" variant="outline" className="flex-1" onClick={() => router.refresh()}>{v.result === "not_judged" || !card ? "Done" : "Share it"}</Button>
        </div>
        : <Keep v={v} who={who} goal={goal && !v.goal?.member} />}
    </div>
  );
}

/** What they're typing, kept in this tab so a reload doesn't lose it. Gone when the tab closes. */
function useDraft(key: string): [string, (t: string) => void] {
  const [text, setText] = useState("");
  useEffect(() => {
    let saved = "";
    try { saved = sessionStorage.getItem(`torch-${key}`) ?? ""; } catch { /* storage is off */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the server can't know the draft
    if (saved) setText((now) => now || saved);
  }, [key]);
  return [text, (t) => {
    setText(t);
    try { if (t) sessionStorage.setItem(`torch-${key}`, t); else sessionStorage.removeItem(`torch-${key}`); } catch { /* storage is off */ }
  }];
}
