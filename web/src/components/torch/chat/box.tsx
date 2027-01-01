"use client";
import { ArrowUp, Lock, Plus, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ACCEPT_ATTR } from "@/lib/project-file-types";
import { PROOF_ACCEPT } from "@/components/projects/use-proof-upload";
import { checkFiles, notAdded } from "@/lib/work-files";
import { useTorch } from "./provider";

// Where you talk to Torch, on its own page: words, photos, video, 3D parts and files, in one box on the horizon. When
// Torch is waiting for something in particular (an answer, an email, a link), the box asks for that.

export function TorchBox({ hint, give, onSay }: { hint: string; /** Words put in the box from outside: the start of a sentence, or something from before sign-up. */ give: { text: string; n: number }; onSay: (text: string, files: File[]) => Promise<string> }) {
  const { chat, flows, working } = useTorch();
  const { taker } = flows, { up } = chat;
  const [text, setText] = useState(give.text);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [seen, setSeen] = useState(give.n);
  if (give.n !== seen) { setSeen(give.n); setText(give.text); }
  // What was flagged goes back in the box to change.
  const start = taker?.start ?? "", [started, setStarted] = useState("");
  if (start !== started) { setStarted(start); if (start) setText(start); }
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (matchMedia("(hover: hover)").matches || give.n) box.current?.focus({ preventScroll: true }); }, [taker?.label, give.n]);

  const takes = taker ? taker.files : "work", proof = takes === "proof";
  const take = async (list: Iterable<File> | null) => {
    if (!takes) return;
    if (proof) { taker?.take("", [...(list ?? [])]); return; }
    const { ok, no } = await checkFiles(list);
    setError(no.length ? notAdded(no) : "");
    setFiles((f) => [...f, ...ok].slice(0, 8));
  };
  const drop = useRef(take);
  useEffect(() => { drop.current = take; });
  useEffect(() => {
    const on = (e: Event) => { void drop.current((e as CustomEvent<FileList>).detail); box.current?.focus({ preventScroll: true }); };
    window.addEventListener("torch:files", on);
    return () => window.removeEventListener("torch:files", on);
  }, []);
  const ready = !working && up.sending === null && (!!text.trim() || files.length > 0 || (proof && up.media.length > 0));
  const send = () => {
    if (!ready) return;
    const t = text.trim(), f = files;
    setError("");
    if (taker) { taker.take(t, f); if (!wrong(taker, t)) { setText(""); setFiles([]); } return; }
    setText(""); setFiles([]);
    void onSay(t, f).then((bad) => { if (bad) { setText(t); setFiles(f); setError(bad); } });
  };
  
  return (
    <form className="tb" aria-label="Talk to Torch" onSubmit={(e) => { e.preventDefault(); send(); }}>
      {files.length > 0 && takes === "work" && <ul className="tb-files" aria-label="Files to send">{files.map((f, i) => <li key={`${f.name}${i}`}><span>{f.name}</span><button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((all) => all.filter((_, x) => x !== i))}><X aria-hidden="true" /></button></li>)}</ul>}
      <div className="tb-row">
        {takes && <label className="tb-add" title={proof ? "Add a photo or video" : "Add a photo, video, 3D model or file"}><Plus aria-hidden="true" /><input type="file" multiple accept={proof ? PROOF_ACCEPT : ACCEPT_ATTR} className="sr-only" aria-label={proof ? "Add a photo or video that shows it" : "Add photos, video, a 3D model or files"} onChange={(e) => { const el = e.target; void take([...(el.files ?? [])]).then(() => { el.value = ""; }); }} /></label>}
        <label htmlFor="torch-box" className="sr-only">{taker?.label ?? "Message Torch"}</label>
        <textarea id="torch-box" ref={box} value={text} rows={1} maxLength={4000} enterKeyHint="send" placeholder={taker?.hint ?? hint}
          onChange={(e) => { setText(e.target.value); setError(""); }}
          onPaste={(e) => { if (e.clipboardData.files.length && !e.clipboardData.getData("text/plain")) { e.preventDefault(); void take([...e.clipboardData.files]); } }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        {taker?.lock && <button type="button" className="tb-lock" aria-pressed={taker.lock.on} aria-label="This work is confidential" title={taker.lock.on ? "Confidential: no files are sent, and I check your words for private details" : "Is this confidential?"} onClick={() => { taker.lock!.set(!taker.lock!.on); setFiles([]); }}><Lock aria-hidden="true" /></button>}
        {chat.busy ? <button type="button" className="tb-send" aria-label="Stop" onClick={chat.stop}><Square className="fill-current" aria-hidden="true" /></button>
          : <button type="submit" className="tb-send" aria-label="Send" disabled={!ready}><ArrowUp aria-hidden="true" /></button>}
      </div>
      {error && <p role="alert" className="tb-bad">{error}</p>}
    </form>
  );
}
/** Whether what was typed stays in the box, because it can't be used as it is. */
const wrong = (t: { label: string }, text: string) => (t.label === "Their email" ? !/^\S+@\S+\.\S+$/.test(text) : t.label === "A link that shows it" ? !!text && !/^https?:\/\/\S+\.\S+$/i.test(text) : t.label === "Your answer" ? text.length < 10 : t.label === "The problem, and what you did" ? text.length < 40 : false);
