"use client";
import { ArrowRight, Check, Loader2, Paperclip, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { guessProject, linksIn, nameFrom, restAfter, soundsLikeResult } from "@/lib/add-work";
import { uploadAttachments } from "@/lib/attach-upload";
import { aiLine, pasted, peekKind } from "@/lib/peek";
import { ACCEPT_ATTR } from "@/lib/project-file-types";
import { lookAtLink } from "@/lib/project-files";
import { shareProject, startProject } from "@/lib/projects";
import { goOver } from "@/lib/torch-work-actions";
import { proofSource } from "@/lib/proof-source";
import { leaksIn } from "@/lib/torch/rules";
import { checkFiles, notAdded } from "@/lib/work-files";
import { LinkPeek, Peek } from "./peek";
import "./log-box.css";

export type Start = { text?: string; files?: File[]; project?: string; n: number };
type Seen = Awaited<ReturnType<typeof lookAtLink>>;
const TEXTY = new Set(["code", "paper", "table", "notebook", "page", "drawing"]);

/** One box that takes anything: a photo, a file, a paste, a link, a sentence. Each thing shows as what it is before it's saved,
 *  and the box says where it will go. No AI is needed for any of it. */
export function LogBox({ projects, files, start, title, extra, onSaved }: { projects: { id: string; title: string }[]; files: boolean; /** Something handed to it: dropped on a project, or shared from another app. */ start?: Start; title?: string; extra?: React.ReactNode; onSaved?: () => void }) {
  const router = useRouter(), calm = useReducedMotion();
  const box = useRef<HTMLTextAreaElement>(null), pick = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(start?.text ?? ""), [held, setHeld] = useState<File[]>([]), [chosen, setChosen] = useState<string | null>(null), [seen, setSeen] = useState<Record<string, Seen | null>>({});
  const [ai, setAi] = useState<boolean | null>(null), [mine, setMine] = useState(""), [onlyMe, setOnlyMe] = useState(false);
  const [step, setStep] = useState(""), [msg, setMsg] = useState(""), [over, setOver] = useState(false), [done, setDone] = useState<{ id: string; title: string; result: boolean } | null>(null);
  const [again, setAgain] = useState<{ id: string; title: string; post?: string } | null>(null);
  const { links, rest } = linksIn(text), busy = step !== "", linkKey = links.join(" ");
  const withAi = ai ?? (links.some((l) => proofSource(l)?.kind === "ai") || held.some((f) => /^AI chat/.test(f.name)));
  const titles = links.map((l) => seen[l]?.title ?? "").filter(Boolean);
  const guess = chosen ?? (projects.length ? guessProject(`${rest} ${held.map((f) => f.name.replace(/[_.-]/g, " ")).join(" ")} ${titles.join(" ")}`, projects)?.id ?? "" : "new");
  const name = nameFrom(rest, held.map((f) => f.name)) || (titles[0] ?? "").slice(0, 90), some = !!(rest || held.length || links.length), on = projects.find((p) => p.id === guess);

  // Each pasted link is looked at once they stop typing it.
  useEffect(() => {
    const next = linkKey.split(" ").filter((l) => l && !(l in seen));
    if (!next.length) return;
    const t = setTimeout(() => { for (const l of next) { setSeen((s) => ({ ...s, [l]: null })); void lookAtLink(l).then((r) => setSeen((s) => ({ ...s, [l]: r })), () => setSeen((s) => ({ ...s, [l]: { title: "", says: "", pic: "", closed: "It couldn't be read. Add a screenshot of it." } }))); } }, 500);
    return () => clearTimeout(t);
  }, [linkKey, seen]);

  const take = async (list: FileList | File[] | null, project?: string) => {
    const { ok, no } = await checkFiles(list);
    // A password or key in the file never gets as far as their work.
    const safe: File[] = [], keys: string[] = [];
    for (const f of ok) {
      const leak = TEXTY.has(peekKind(f.name)) ? leaksIn(await f.slice(0, 2_000_000).text(), false)[0] : undefined;
      if (leak) keys.push(`${f.name} has what looks like a password or key in it (${leak.text}). Take it out, then add it again.`); else safe.push(f);
    }
    setMsg([no.length ? notAdded(no) : "", ...keys].filter(Boolean).join(" ")); setDone(null);
    if (safe.length) setHeld((h) => [...h, ...safe].slice(0, 10));
    if (project) setChosen(project);
  };
  const [given, setGiven] = useState(-1);
  useEffect(() => {
    if (!start || start.n === given) return;
    const t = setTimeout(() => { setGiven(start.n); if (start.files?.length) void take(start.files, start.project); else if (start.project) setChosen(start.project); if (start.text) setText(start.text); setDone(null); box.current?.focus(); }, 0);
    return () => clearTimeout(t);
  }, [start, given]);

  const save = async () => {
    if (busy || (!some && !again)) return;
    if (again) {
      setMsg(""); setStep("Uploading");
      const left = held, failed = await uploadAttachments({ projectId: again.id, postId: again.post, links: [], files: left.map((file) => ({ key: crypto.randomUUID(), file, name: file.name || "photo.png" })), onStep: setStep }).catch(() => left.map((f) => f.name));
      setStep(""); setHeld(left.filter((f) => failed.includes(f.name || "photo.png")));
      if (failed.length) return setMsg(`${failed.join(", ")} still didn't upload. Check your connection, then try again.`);
      setAgain(null); setDone({ id: again.id, title: again.title, result: false }); router.refresh();
      return;
    }
    if (!guess) return setMsg("Pick the project this goes on, or start a new one with it.");
    if (guess === "new" && !name) return setMsg("Say what it is in a few words, like “a camera slider”.");
    if (withAi && mine.trim().length < 4) return setMsg("Say which part was yours. The people who read this rely on it.");
    if (leaksIn(`${rest} ${mine}`, false).length) return setMsg("There's what looks like a password or key in your words. Take it out first.");
    setMsg(""); setStep("Saving");
    const up = { files: held.map((file) => ({ key: crypto.randomUUID(), file, name: file.name || "photo.png" })), links, titles: Object.fromEntries(links.flatMap((l) => (seen[l]?.title ? [[l, seen[l]!.title]] : []))), onStep: setStep };
    const said = [rest, withAi ? aiLine(mine) : ""].filter(Boolean).join("\n\n");
    try {
      if (guess === "new") {
        const about = [restAfter(name, rest), withAi ? aiLine(mine) : ""].filter(Boolean).join("\n\n");
        const r = await startProject(name, withAi && !rest ? `${name}. ${aiLine(mine)}` : about, onlyMe);
        if (!r.ok || !r.id) { setMsg(r.message); return; }
        const failed = await uploadAttachments({ projectId: r.id, ...up });
        if (failed.length) { setAgain({ id: r.id, title: name }); setHeld(held.filter((f) => failed.includes(f.name || "photo.png"))); setText(""); setMsg(`${name} is saved, but ${failed.join(", ")} didn't upload.`); return; }
        onSaved?.(); router.push(`/projects/${r.id}?new=1`);
        return;
      }
      const r = await shareProject(guess, said, { attachments: up.files.length + links.length > 0 });
      if (!r.ok) { setMsg(r.message); return; }
      const failed = await uploadAttachments({ projectId: guess, postId: r.postId, ...up });
      void goOver(guess);
      if (failed.length) { setAgain({ id: guess, title: on!.title, post: r.postId }); setHeld(held.filter((f) => failed.includes(f.name || "photo.png"))); setText(""); setMsg(`Your words are saved, but ${failed.join(", ")} didn't upload.`); router.refresh(); return; }
      setDone({ id: guess, title: on!.title, result: soundsLikeResult(rest) });
      setText(""); setHeld([]); setChosen(null); setAi(null); setMine(""); router.refresh();
    } catch { setMsg("That didn't save. Check your connection and try again."); }
    finally { setStep(""); }
  };

  return (
    <form className="ab" aria-label="Add your work" data-tour="projects" data-log-box="" onSubmit={(e) => { e.preventDefault(); void save(); }}
      onDragOver={(e) => { if (files && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
      onDrop={(e) => { const url = e.dataTransfer.getData("text/uri-list"); if (files && e.dataTransfer.files.length) { e.preventDefault(); setOver(false); void take(e.dataTransfer.files); } else if (url && e.target !== box.current) { e.preventDefault(); setText((t) => `${t} ${url}`.trim()); } }}>
      <label htmlFor="add-work">{on && chosen ? `Add an update to ${on.title}` : title ?? (projects.length ? "What did you make or do?" : "Show one thing you made")}</label>
      <textarea id="add-work" ref={box} rows={2} maxLength={3000} value={text} onChange={(e) => { setText(e.target.value); setDone(null); setMsg(""); }} placeholder={projects.length ? "Say it, paste it or drop it: a photo, a file, code, a link, an AI chat" : "A camera slider for our film club. Drop a photo, paste a link, anything."}
        onPaste={(e) => {
          if (!files) return;
          if (e.clipboardData.files.length) { e.preventDefault(); void take(e.clipboardData.files); return; }
          const t = e.clipboardData.getData("text/plain"), as = pasted(t);
          if (as) { e.preventDefault(); void take([new File([t], as.name, { type: "text/plain" })]); if (as.ai) setAi(true); }
        }} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void save(); } }} />
      {(held.length > 0 || links.length > 0) && <ul className="ab-held" aria-label="Added to this" data-one={held.length + links.length === 1 || undefined}>
        <AnimatePresence initial={false}>
          {held.map((f) => <motion.li key={`${f.name}${f.size}${f.lastModified}`} layout={!calm} initial={calm ? false : { opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}><Peek name={f.name || "photo.png"} src={f} live /><button type="button" className="glass-over" aria-label={`Take off ${f.name}`} disabled={busy} onClick={() => { const left = held.filter((x) => x !== f); setHeld(left); if (!left.length) { setAgain(null); setMsg(""); } }}><X aria-hidden="true" /></button></motion.li>)}
          {links.map((l) => <motion.li key={l} layout={!calm} initial={calm ? false : { opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} aria-busy={!seen[l] || undefined}><LinkPeek key={seen[l] ? "in" : "out"} url={l} name={seen[l]?.title ?? ""} pic={seen[l]?.pic} says={seen[l]?.says} closed={seen[l]?.closed && `${seen[l]!.closed}${/\bor$/.test(seen[l]!.closed) ? " add" : " Add"} a screenshot so people can see it.`} live={false} /><button type="button" className="glass-over" aria-label="Take off this link" disabled={busy} onClick={() => setText((t) => t.replace(l, "").trim())}><X aria-hidden="true" /></button></motion.li>)}
        </AnimatePresence>
      </ul>}
      {withAi && some && <div className="ab-ai"><label htmlFor="ab-mine">Which part was yours?</label><input id="ab-mine" value={mine} maxLength={240} onChange={(e) => setMine(e.target.value)} placeholder="I set the limits, checked its math and ran the test" /><p>Your work will say it was made with AI, next to this.</p></div>}
      <div className="ab-foot">
        {files && <><input ref={pick} type="file" multiple accept={ACCEPT_ATTR} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { const el = e.target; void take(el.files).then(() => { el.value = ""; }); }} /><button type="button" className="ab-pick" disabled={busy} onClick={() => pick.current?.click()}><Paperclip aria-hidden="true" /> Any file</button></>}
        {some && <button type="button" className="ab-pick" aria-pressed={withAi} disabled={busy} onClick={() => setAi(!withAi)}><Sparkles aria-hidden="true" /> Made with AI</button>}
        {some && !again && projects.length > 0 && <label className="ab-where"><span>Goes on</span><select value={guess} onChange={(e) => setChosen(e.target.value)} disabled={busy}>{!guess && <option value="">Pick a project</option>}<option value="new">A new project{name ? `: ${name}` : ""}</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
        {some && !again && guess === "new" && <label className="ab-where"><span>Seen by</span><select value={onlyMe ? "me" : "all"} onChange={(e) => setOnlyMe(e.target.value === "me")} disabled={busy}><option value="all">Everyone</option><option value="me">Only me for now</option></select></label>}
        {!some && extra}
        <button type="submit" className="ab-go" disabled={(!some && !again) || busy}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />}{step || (again ? "Try the upload again" : guess === "new" ? "Make the project" : "Add it")}</button>
      </div>
      {some && held.length > 0 && !msg && !onlyMe && <p className="ab-note">Only add what&apos;s yours to show. Leave out anything your school or employer keeps private.</p>}
      {msg && <p role="alert" className="ab-msg">{msg}</p>}
      <AnimatePresence>{done && <motion.p role="status" className="ab-done" initial={calm ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Check aria-hidden="true" /> <span>Added to <Link href={`/projects/${encodeURIComponent(done.id)}`} onClick={onSaved}>{done.title}</Link>.{done.result && " That sounds like a result."}</span> <Link href={`/projects/${encodeURIComponent(done.id)}?ask=1#milestones`} onClick={onSaved}>Ask someone who saw it to sign <ArrowRight aria-hidden="true" /></Link></motion.p>}</AnimatePresence>
      {over && <div className="ab-drop" aria-hidden="true">Drop it here</div>}
    </form>
  );
}
