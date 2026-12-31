"use client";
import { AnimatePresence, motion } from "motion/react";
import { Paperclip, AtSign, Box, Check, FlaskConical, FolderGit2, Hash, HelpCircle, ImagePlus, Loader2, Megaphone, Plus, Rocket, Undo2, Upload, Users, Video, Wand2, X } from "lucide-react";
import { LOG_OPEN } from "@/lib/log-box";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar, Button, menuCls, menuItemCls } from "@/components/ui";
import { POST_KINDS, cn } from "@/lib/forge";
import { BUILD_KEY, cleanBuild } from "@/lib/front-door";
import { createPost, type ComposeState } from "./actions";
import { AttachmentTray, useAttachments } from "@/components/media/attach";
import { useCopilot } from "@/components/copilot/use-copilot";
import { uploadAttachments, uploadPostAttachments, type PendingFile } from "@/lib/attach-upload";
import { MODEL_ACCEPT_ATTR, kindOfFile, maxBytesFor } from "@/lib/project-file-types";
import { useMentions } from "@/components/mentions/mention-menu";
import { MAX_TAGS, hashtagFor, hashtagParts, hashtagsIn } from "@/lib/hashtags";
import { mentionParts } from "@/lib/mention-text";

const KIND_ICON = { update: Megaphone, question: HelpCircle, result: FlaskConical, project: Rocket } as const;
const MAX = 3000;
// Three ways in, for when "what did you build" is the wrong question today.
const STARTS = [
  { id: "broke", kind: "result", label: "Something broke", hint: "What broke, how did you find out, and what fixed it?" },
  { id: "worked", kind: "result", label: "It worked", hint: "What works now, and how do you know? A number helps." },
  { id: "help", kind: "question", label: "I'm stuck", hint: "What are you trying to do, and what have you tried?" },
] as const;

// Home's box: what you built, what broke, or what you're stuck on, with photos, video or a 3D part, by pick, drop or
// paste. One line until you start. Torch can polish the draft in place; asking Torch is the box at the foot of the page.
export function Composer({ first, last, interests, userId, mediaEnabled = false, captionsEnabled = false, avatarSrc, copilot = false, mentionsEnabled = false, projects = [], clubs = [], initialProject, defaultShareTo, fresh = false }: { /** Nothing of theirs here yet: what they typed on the landing page is waiting in the box. */ fresh?: boolean; first: string; last: string; interests: string[]; userId: string; mediaEnabled?: boolean; captionsEnabled?: boolean; avatarSrc?: string | null; copilot?: boolean; projects?: { id: string; title: string }[]; clubs?: { id: string; name: string }[]; initialProject?: string; mentionsEnabled?: boolean; defaultShareTo?: string }) {
  // Posting awaits the action itself rather than going through useActionState: that state only
  // lands when its transition commits, and a response that carries a re-rendered page (a session
  // cookie refreshed mid-action does that) held a saved post as "not posted" (Linear FIX-45).
  const [state, setState] = useState<ComposeState>({ ok: false, message: "", nonce: 0 });
  const [pending, setPending] = useState(false);
  const [parts, setParts] = useState<PendingFile[]>([]);
  const [partError, setPartError] = useState("");
  const [step, setStep] = useState("");
  const [start, setStart] = useState("");
  const [woken, setWoken] = useState(false); // opened, and it stays open until it's posted
  const send = async (form: FormData) => {
    if (pending) return;
    setPending(true);
    try {
      const r = await createPost(state, form);
      // Its 3D parts go up once there's a post to put them on: a project's go in that project's files too.
      if (r.ok && r.id && parts.length) {
        const add = { postId: r.id, files: parts, links: [], onStep: setStep }, to = String(form.get("project_id") ?? "");
        const failed = await (to ? uploadAttachments({ projectId: to, ...add }) : uploadPostAttachments(add)).catch(() => parts.map((f) => f.name));
        setStep("");
        setPartError(failed.length ? `Posted, but ${failed.join(", ")} didn't upload. Edit the post to add it again.` : "");
      }
      if (r.ok) try { localStorage.removeItem(BUILD_KEY); } catch { /* private window */ }
      setState(r);
    }
    catch { setState((s) => ({ ...s, ok: false, message: "Couldn't post. Check your connection and try again." })); }
    finally { setPending(false); }
  };
  const [kind, setKind] = useState<string>("update");
  // Which project it's about comes first (your latest one); "general update" is allowed, not the default.
  // null = automatic (your latest project, even one started a moment ago); a string = what you chose
  // ("" = no project, after the chip's ×).
  const [chosenProject, setProjectId] = useState<string | null>(projects.find((p) => p.id === initialProject)?.id ?? null);
  const projectId = chosenProject ?? projects[0]?.id ?? "";
  // Who sees it: your chapter by default when you have one (Linear FIX-71), else your record.
  const [shareTo, setShareTo] = useState<string>(clubs.some((c) => c.id === defaultShareTo) ? defaultShareTo! : "");
  const [body, setBody] = useState("");
  const [dragging, setDragging] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const partRef = useRef<HTMLInputElement>(null);
  const att = useAttachments(userId);
  const ai = useCopilot();
  const at = useMentions({ text: body, setText: (v) => { setBody(v.slice(0, MAX)); setBefore(null); }, ref: textRef, enabled: mentionsEnabled, projects, onProject: (p) => setProjectId(p.id) });
  // The project this post is about: picked automatically (the one you came from, else your latest),
  // switched by typing @ and its name, or dropped with the chip's ×. No dropdown.
  const linked = projects.find((p) => p.id === projectId) ?? null;

  const [focused, setFocused] = useState(false);
  const open = woken || focused || !!body || att.slots.length > 0 || parts.length > 0 || !!initialProject;
  const begin = (id: string) => { const x = STARTS.find((s) => s.id === id)!; setStart(id); setKind(x.kind); setWoken(true); requestAnimationFrame(() => textRef.current?.focus()); };

  // Polish with Torch: rewrites the draft in place; Undo brings the original back.
  const [before, setBefore] = useState<string | null>(null);
  const polish = async () => {
    if (!body.trim() || ai.busy) return;
    const original = body;
    setBefore(original);
    const out = await ai.run({ task: "post", input: original, kind: kind as "update" | "question" | "result" | "project" }, (full) => setBody(full.slice(0, MAX)));
    if (out === null) { setBody(original); setBefore(null); }
  };

  const pickFiles = (files: FileList | File[]) => {
    if (!files.length) return;
    const all = [...files], mine = all.filter((f) => kindOfFile(f.name) === "model"), rest = all.filter((f) => !mine.includes(f));
    const big = mine.find((f) => f.size > maxBytesFor(f.name));
    setPartError(big ? `${big.name} is over 50 MB.` : "");
    setParts((l) => [...l, ...mine.filter((f) => f !== big).map((file) => ({ key: crypto.randomUUID(), file, name: file.name }))].slice(0, 4));
    if (rest.length) void att.add(rest);
    requestAnimationFrame(() => textRef.current?.focus());
  };
  // Files dropped on the feed's own "your first post" (first-post.tsx) land here too.
  const add = useRef<(f: File[]) => void>(() => {});
  useEffect(() => { add.current = pickFiles; });

  // Arriving from Create → Post (/feed#composer): open the box, ready to type.
  // Also when you're already here: Next changes the hash with pushState, which fires no event, so
  // the Create sheet sends "forge:compose" instead.
  useEffect(() => {
    const start = (e?: Event) => requestAnimationFrame(() => {
      const d = (e as CustomEvent | undefined)?.detail as { files?: File[]; pick?: boolean } | undefined;
      if (d?.files) add.current(d.files);
      if (d?.pick) photoRef.current?.click();
      setWoken(true); textRef.current?.focus(); textRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); });
    const raf = location.hash === "#composer" ? start() : 0;
    window.addEventListener("forge:compose", start);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("forge:compose", start); };
  }, []);

  // Clear after a successful post (adjusting state during render, not in an effect), then refresh
  // the page to show it: createPost doesn't revalidate (see there).
  const router = useRouter();
  useEffect(() => { if (state.nonce > 0) router.refresh(); }, [state.nonce, router]);
  const [seenNonce, setSeenNonce] = useState(0);
  if (state.nonce !== seenNonce) {
    setSeenNonce(state.nonce);
    setBody("");
    setKind("update");
    setParts([]);
    setStart("");
    setWoken(false);
    setBefore(null);
    att.clear();
    at.reset();
  }

  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => { try { const said = cleanBuild(localStorage.getItem(BUILD_KEY) ?? ""); if (said) setBody((b) => b || said); } catch { /* private window */ } }, 0);
    return () => clearTimeout(t);
  }, [fresh]);

  // The box grows with what you write (up to max-h-80) and shrinks back once it's posted or cleared.
  // Empty and not focused, it's one line (FIX-92: a calmer Home); tapping in opens it to three.
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [body, focused, open]);

  // Tags are the #tags written in the text (lib/hashtags.ts); more than three, and the rest are greyed.
  const tags = hashtagsIn(body);
  const extraTags = new Set(hashtagParts(body).flatMap((p) => (typeof p === "string" ? [] : [p.tag]))).size - tags.length;
  // The @ and # tools type at the caret (with a space before if needed), then keep typing from there.
  const insert = (s: string) => {
    const el = textRef.current;
    const start = el?.selectionStart ?? body.length, end = el?.selectionEnd ?? body.length;
    const pre = body.slice(0, start);
    const add = (pre && !/\s$/.test(pre) ? " " : "") + s;
    setBody((pre + add + body.slice(end)).slice(0, MAX));
    setBefore(null);
    requestAnimationFrame(() => { if (!el) return; el.focus(); const c = start + add.length; el.setSelectionRange(c, c); at.track(el); });
  };
  const remaining = MAX - body.length;

  return (
    <form
      ref={formRef}
      onSubmit={(e) => { e.preventDefault(); void send(new FormData(e.currentTarget)); }}
      onDragOver={(e) => { if (mediaEnabled && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragging(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
      onDrop={(e) => { if (!mediaEnabled) return; e.preventDefault(); setDragging(false); pickFiles(e.dataTransfer.files); }}
      // While you type or a menu is open, the box sits above what's around it, so the @ list and the
      // tool menus are never drawn under them.
      className="cp feed-card focus-within:z-30 has-[[aria-expanded=true]]:z-30 has-[[role=listbox]]:z-30" data-open={open || undefined}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node) && document.hasFocus()) setWoken(false); }}
    >
      <input type="hidden" name="kind" value={kind} />
      {projectId && <input type="hidden" name="project_id" value={projectId} />}
      {shareTo && <input type="hidden" name="community_id" value={shareTo} />}
      {parts.length > 0 && <input type="hidden" name="files" value="1" />}
      <input type="hidden" name="media" value={JSON.stringify(att.media)} />
      {at.mentions.length > 0 && <input type="hidden" name="mentions" value={JSON.stringify(at.mentions)} />}
      <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(e) => { if (e.target.files) pickFiles(e.target.files); e.target.value = ""; }} />
      <input ref={videoRef} type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(e) => { if (e.target.files) pickFiles(e.target.files); e.target.value = ""; }} />
      <input ref={partRef} type="file" accept={MODEL_ACCEPT_ATTR} multiple hidden onChange={(e) => { if (e.target.files) pickFiles(e.target.files); e.target.value = ""; }} />

      <div className="cp-row">
        <Avatar first={first} last={last} size={44} src={avatarSrc} />
        <label htmlFor="create-box" className="sr-only">{`What are you building, ${first}?`}</label>
        <div className="cp-field">
          {/* The words you type, drawn underneath the (transparent) text box so #tags and @mentions can
              carry colour. Same font, padding and wrapping; only colours differ, so the caret lines up. */}
          <div ref={mirrorRef} aria-hidden="true" className="cp-words pointer-events-none absolute inset-0 overflow-hidden break-words whitespace-pre-wrap text-text">
            {mentionParts(body, linked ? [...at.mentions, { id: `project:${linked.id}`, name: linked.title }] : at.mentions).map((p, i) =>
              typeof p === "string"
                ? hashtagParts(p).map((h, j) => typeof h === "string" ? h : <span key={`${i}-${j}`} className={tags.includes(h.tag) ? "text-[var(--tag)]" : "text-faint"}>{h.written}</span>)
                : <span key={i} className="rounded-[3px] bg-[color-mix(in_oklab,var(--text)_9%,transparent)]">@{p.name}</span>)}
            {"\n "}
          </div>
          <textarea
            id="create-box"
            ref={textRef}
            name="body"
            value={body}
            onChange={(e) => { setBody(e.target.value); setBefore(null); at.track(e.target); }}
            onSelect={(e) => at.track(e.currentTarget)}
            {...at.inputProps}
            onFocus={() => { setFocused(true); setWoken(true); }}
            onBlur={() => { setFocused(false); at.close(); }}
            onPaste={(e) => { const files = [...e.clipboardData.files]; if (files.length && mediaEnabled) { e.preventDefault(); pickFiles(files); } }}
            onKeyDown={(e) => { if (at.onKeyDown(e)) return; if ((e.metaKey || e.ctrlKey) && e.key === "Enter") formRef.current?.requestSubmit(); }}
            maxLength={MAX}
            rows={open ? 3 : 1}
            placeholder={(open && STARTS.find((x) => x.kind === kind && x.id === start)?.hint) || `What did you build today, ${first}?`}
            onScroll={(e) => { if (mirrorRef.current) mirrorRef.current.scrollTop = e.currentTarget.scrollTop; }}
            style={{ outline: "none" }}
            className="cp-words no-scrollbar relative block max-h-80 w-full resize-none bg-transparent text-transparent caret-[var(--text)] selection:bg-[color-mix(in_oklab,var(--accent)_22%,transparent)] placeholder:text-faint focus:outline-none"
          />
          {at.menu}
        </div>
      </div>

      {/* Before you start: what you could show, one tap each. */}
      {!open && (
        <div className="cp-starts" role="group" aria-label="Start a post">
          <button type="button" disabled={!mediaEnabled} onClick={() => photoRef.current?.click()}><ImagePlus aria-hidden="true" /> Photo</button>
          <button type="button" disabled={!mediaEnabled} onClick={() => videoRef.current?.click()}><Video aria-hidden="true" /> Video</button>
          <button type="button" onClick={() => partRef.current?.click()}><Box aria-hidden="true" /> 3D part</button>
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent(LOG_OPEN, { cancelable: true, detail: {} }))}><Paperclip aria-hidden="true" /> Any file</button>
          <span aria-hidden="true" />
          {STARTS.map((x) => <button key={x.id} type="button" data-plain="" onClick={() => begin(x.id)}>{x.label}</button>)}
        </div>
      )}

      {/* Posting: what you've attached, then one toolbar (add media, polish with Torch, post). */}
      {open && (
        <>
          <div role="group" aria-label="Linked project" className="mt-2 flex min-w-0 items-center gap-1.5 px-1 text-xs">
            {!projects.length ? null : linked ? (
              <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-surface-2 py-1 pr-1 pl-2.5 text-text-2">
                <FolderGit2 className="size-3.5 shrink-0 text-faint" /><span className="truncate">{linked.title}</span>
                <button type="button" onClick={() => setProjectId("")} aria-label="Post without a project" title="Post without a project" className="grid size-6 shrink-0 place-items-center rounded-full text-faint transition hover:bg-hover hover:text-text"><X className="size-3" /></button>
              </span>
            ) : (
              <span className="text-muted">Type @ to say which project it&apos;s about</span>
            )}
          </div>
          {parts.length > 0 && <ul className="cp-parts" aria-label="3D parts">{parts.map((f) => <li key={f.key}><p><Box aria-hidden="true" /><span className="truncate">{f.name}</span><button type="button" aria-label={`Remove ${f.name}`} onClick={() => setParts((l) => l.filter((x) => x !== f))}><X aria-hidden="true" /></button></p></li>)}</ul>}
          {extraTags > 0 && <p className="mt-1.5 px-1 text-[11px] text-faint">Only the first {MAX_TAGS} tags count; the grey ones won&apos;t be added.</p>}
          {mediaEnabled && <AttachmentTray slots={att.slots} onRemove={att.remove} onRetry={att.retry} onEdit={att.edit} compare={att.compare} onCompare={att.setCompare} captions={captionsEnabled} />}
          {/* The tools, in one row that fits a phone: icons there, names on wider screens. */}
          <div className="mt-2.5 flex items-center gap-0.5">
            <IconTool label="Add a photo" disabled={!mediaEnabled || att.full} onClick={() => photoRef.current?.click()}><ImagePlus className="size-[18px]" /></IconTool>
            <IconTool label="Add a video" disabled={!mediaEnabled || att.full} onClick={() => videoRef.current?.click()}><Video className="size-[18px]" /></IconTool>
            <IconTool label="Add a 3D part" onClick={() => partRef.current?.click()}><Box className="size-[18px]" /></IconTool>
            {(mentionsEnabled || projects.length > 0) && <IconTool label={mentionsEnabled ? "Mention someone or link a project" : "Link a project"} onClick={() => insert("@")}><AtSign className="size-[18px]" /></IconTool>}
            <TagTool interests={interests} tags={tags} onPick={(t) => insert(`${t} `)} />
            <KindMenu kind={kind} setKind={setKind} />
            {clubs.length > 0 && <AudienceTool clubs={clubs} shareTo={shareTo} setShareTo={setShareTo} />}
            {copilot && (ai.busy
              ? <button type="button" onClick={ai.stop} aria-label="Stop polishing" className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted"><Loader2 className="size-4 animate-spin" /><span className="hidden sm:inline">Polishing…</span></button>
              : before !== null
                ? <button type="button" onClick={() => { setBody(before); setBefore(null); }} aria-label="Undo polish" className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted hover:bg-hover hover:text-text"><Undo2 className="size-4" /><span className="hidden sm:inline">Undo polish</span></button>
                : <button type="button" onClick={() => void polish()} disabled={!body.trim()} aria-label="Polish with Torch" title="Polish with Torch" className="ai-chip inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-text-2 transition hover:text-text active:scale-95 disabled:pointer-events-none disabled:opacity-40"><Wand2 className="size-4 text-accent" /><span className="hidden sm:inline">Polish</span></button>)}
            <span className="ml-auto flex shrink-0 items-center gap-2.5">
              <span className="hidden sm:block"><CharRing used={body.length} max={MAX} /></span>
              {remaining <= 200 && <span className={cn("text-xs tabular-nums", remaining < 0 ? "text-danger" : "text-faint")}>{remaining}</span>}
              {(body || att.slots.length > 0 || parts.length > 0) && <button type="button" onClick={() => { setBody(""); setBefore(null); setParts([]); att.clear(); at.reset(); }} className="hidden text-sm text-muted transition hover:text-text sm:block">Clear</button>}
              <Button type="submit" disabled={pending || att.busy || ai.busy || !body.trim()}>
                {(pending || step) && <Loader2 className="size-4 animate-spin" />} {step || "Post"}
              </Button>
            </span>
          </div>
          {(att.error || partError || state.message || ai.error) && <p role="alert" className="mt-2 px-1 text-sm text-danger">{att.error || partError || state.message || ai.error}</p>}
        </>
      )}

      <AnimatePresence>
        {dragging && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-0 grid place-items-center rounded-3xl border-2 border-dashed border-accent bg-surface/90 backdrop-blur-sm">
            <div className="flex flex-col items-center gap-2 text-sm font-medium"><Upload className="size-6 text-accent" /> Drop a photo, a video or a 3D part</div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

// A small icon button in the composer (photo, video), with its name for screen readers and on hover.
function IconTool({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label}
      className="grid size-9 place-items-center rounded-full transition hover:bg-hover active:scale-90 disabled:pointer-events-none disabled:opacity-40">
      {children}
    </button>
  );
}

// A tool that opens a small menu (post type, tags); Escape or a click outside closes it. Icon-only
// on a phone, with its name beside the icon on wider screens.
const TOOL = "inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm text-text-2 transition hover:bg-hover hover:text-text active:scale-95";
function ToolMenu({ icon, name, label, children, width = 224 }: { icon: React.ReactNode; name?: React.ReactNode; label: string; children: (close: () => void) => React.ReactNode; width?: number }) {
  const [open, setOpen] = useState(false);
  // Where the menu sits: under the tool, slid left or right just enough to stay 16px inside the screen.
  const [place, setPlace] = useState({ left: 0, width });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" aria-label={label} title={label} aria-expanded={open} aria-haspopup="true"
        onClick={() => {
          const r = box.current?.getBoundingClientRect();
          if (r) { const w = Math.min(width, innerWidth - 32); setPlace({ width: w, left: Math.max(16 - r.left, Math.min(0, innerWidth - 16 - w - r.left)) }); }
          setOpen(!open);
        }}
        className={cn(TOOL, open && "bg-hover text-text")}>
        {icon}{name && <span className="hidden max-w-[9rem] truncate sm:inline">{name}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.98 }} transition={{ duration: 0.14 }}
            style={place} className={cn(menuCls, "absolute top-full z-40 mt-1.5")}>
            {children(() => setOpen(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// What kind of post: update, question, result or project.
function KindMenu({ kind, setKind }: { kind: string; setKind: (k: string) => void }) {
  const current = POST_KINDS.find((k) => k.id === kind) ?? POST_KINDS[0];
  const Icon = KIND_ICON[current.id as keyof typeof KIND_ICON];
  return (
    <ToolMenu icon={<Icon className="size-[18px] shrink-0" />} name={current.label} label={`Post type: ${current.label}`} width={176}>
      {(close) => (
        <div role="radiogroup" aria-label="Post type" className="flex flex-col">
          {POST_KINDS.map((k) => {
            const KIcon = KIND_ICON[k.id as keyof typeof KIND_ICON];
            const on = k.id === kind;
            return (
              <button key={k.id} type="button" role="radio" aria-checked={on} onClick={() => { setKind(k.id); close(); }} className={cn(menuItemCls, on && "bg-hover text-text")}>
                <KIcon className="size-4" /> {k.label}{on && <Check className="ml-auto size-3.5 text-accent" />}
              </button>
            );
          })}
        </div>
      )}
    </ToolMenu>
  );
}

// Tags: type #anything to make your own; this menu starts one, or adds one of your interests.
function TagTool({ interests, tags, onPick }: { interests: string[]; tags: string[]; onPick: (written: string) => void }) {
  const full = tags.length >= MAX_TAGS;
  return (
    <ToolMenu icon={<Hash className={cn("size-[18px] shrink-0", tags.length > 0 && "text-[var(--tag)]")} />} name={tags.length ? `${tags.length}/${MAX_TAGS}` : undefined} label={`Tags (${tags.length} of ${MAX_TAGS})`} width={288}>
      {(close) => (
        <div className="p-1.5">
          <button type="button" disabled={full} onClick={() => { onPick("#"); close(); }} className={cn(menuItemCls, "w-full disabled:opacity-40")}>
            <Plus className="size-4" /> New tag <span className="ml-auto text-xs text-faint">type #anything</span>
          </button>
          {interests.length > 0 && (
            <>
              <p className="px-2 pt-2 pb-1.5 text-[11px] text-faint">Your interests</p>
              <div className="flex flex-wrap gap-1.5 px-1">
                {interests.map((t) => {
                  const on = tags.includes(t);
                  return (
                    <button key={t} type="button" disabled={on || full} onClick={() => { onPick(hashtagFor(t)); close(); }}
                      className="rounded-full border border-line px-2.5 py-1 text-xs text-[var(--tag)] transition hover:border-line-strong disabled:opacity-40">
                      {hashtagFor(t)}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <p className="px-2 pt-2.5 text-[11px] text-faint">Up to {MAX_TAGS}, so the right people find it.</p>
        </div>
      )}
    </ToolMenu>
  );
}

// Who sees it: your record (your profile and the project), or also one of your clubs (so the club sees work it may verify). A real
// select under the icon, so a phone opens its own picker.
function AudienceTool({ clubs, shareTo, setShareTo }: { clubs: { id: string; name: string }[]; shareTo: string; setShareTo: (v: string) => void }) {
  const club = clubs.find((c) => c.id === shareTo);
  return (
    <span className={cn(TOOL, "relative", club && "text-text")}>
      <Users className="size-[18px] shrink-0" />
      <span className="hidden max-w-[9rem] truncate sm:inline">{club ? club.name : "Your record"}</span>
      {club && <span aria-hidden="true" className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-ok sm:hidden" />}
      <label className="sr-only" htmlFor="compose-club">Also share with</label>
      <select id="compose-club" value={shareTo} onChange={(e) => setShareTo(e.target.value)} title="Also share with a club" className="absolute inset-0 cursor-pointer opacity-0">
        <option value="">Your record</option>
        {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </span>
  );
}

// How much of the 3,000 characters is used, as a small ring that fills in.
function CharRing({ used, max }: { used: number; max: number }) {
  const r = 9;
  const c = 2 * Math.PI * r;
  const pct = Math.min(used / max, 1);
  return (
    <svg viewBox="0 0 24 24" className="size-6 -rotate-90" aria-label={`${used} of ${max} characters`} role="img">
      <circle cx="12" cy="12" r={r} fill="none" stroke="var(--border)" strokeWidth="2.5" />
      <circle cx="12" cy="12" r={r} fill="none" stroke={pct > 0.93 ? "var(--danger)" : "var(--accent)"} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} className="transition-[stroke-dashoffset] duration-200" />
    </svg>
  );
}

