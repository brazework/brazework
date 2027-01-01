"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { goOver, resultTaken } from "@/lib/torch-work-actions";
import { sendFile } from "@/components/torch/interview";
import { DISMISS_PREFIX } from "@/lib/dismiss";
import type { FirstSessionStep } from "@/lib/first-session";
import { setGoal } from "@/lib/goal-actions";
import { GOAL_HELP, type GoalKind } from "@/lib/goals";
import { localDay } from "@/lib/local-day";
import { addMilestone, addMilestoneEvidence, saveMilestoneDraft } from "@/lib/milestones";
import { readShot } from "@/lib/model-shot";
import { kindOfFile } from "@/lib/project-file-types";
import { startProject } from "@/lib/projects";
import { wireMedia } from "@/lib/proof-media";
import { torchAddArtifact, torchAnswer, torchBegin, torchLook, torchOpen, torchResolveLeak, torchStartMine, torchSubmit, type View } from "@/lib/torch/actions";
import { fetchWork, pictureOf } from "@/lib/torch/eyes";
import { fieldFor } from "@/lib/torch/lead";
import type { Spot } from "@/lib/torch/rules";
import { workShot, type Shot } from "@/lib/torch/work-shots";
import { RELATIONSHIPS } from "@/lib/vouch-email";
import { requestVouch } from "@/lib/vouches";
import { checkFiles, notAdded, sendFiles } from "@/lib/work-files";
import { workName } from "@/lib/work-name";
import type { Chat, Msg } from "./use-chat";

// What happens inside the conversation, a message at a time: saving new work, Torch's three questions about it, asking
// someone who was there to sign, and where you're headed. Each step says its line and hears your answer in the same
// thread, with the same server checks as before. Nothing is sent to anyone until you press the button that says so.

export type Project = { id: string; title: string };
type Club = { id: string; name: string };
/** Where the box's words go while Torch is waiting for something in particular. */
export type Taker = { hint: string; label: string; min?: string; files?: "work" | "proof"; lock?: { on: boolean; set: (on: boolean) => void }; start?: string; take: (text: string, files: File[]) => void };
type Reply = { ok: boolean; message?: string; view?: View };
export type Talking = { key: string; project: Project; field: string; secret: boolean; files: File[]; told: string; sent: string; busy: string; error: string; seen: { text: string; spot: Spot | null }[]; at: number; stage: "tell" | "private" | "ready" | "ask" | "stuck" | "closing" | "done" };
export type SignFacts = { student: boolean; clubs: Club[]; askLinkedin: boolean; told: string[]; field: string | null };
export type Signing = SignFacts & { project: Project; draft: { id: string; title: string; hasProof: boolean } | null; stage: "what" | "proof" | "who" | "how" | "linkedin" | "check"; title: string; /** Who they said saw it, in their words. */ saw?: string; /** Torch found the result: it stops being offered once it's kept or sent. */ found?: boolean; link: string; date: string; email: string; club: Club | null; how: string; linkedin: string; busy: string; error: string };

const later = (part: "explain" | "sign", project: string) => { document.cookie = `${DISMISS_PREFIX}lead-${part}=${project}; path=/; max-age=31536000; samesite=lax`; };
export const isEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s.trim());
const isLink = (s: string) => /^https?:\/\/\S+\.\S+$/i.test(s.trim());
export const relation = (id: string) => (RELATIONSHIPS[id as keyof typeof RELATIONSHIPS] ?? "someone who saw the work").replace(/^(a|their lab's) /, (m) => (m === "a " ? "my " : "my lab's "));
const ENOUGH = 120, MIN_TOLD = 40, MIN_ANSWER = 10;

export const shotsOf = (files: File[]): NonNullable<Msg["shots"]> => files.flatMap((f) => { const kind = kindOfFile(f.name); return kind === "image" || kind === "video" || kind === "model" ? [{ kind, src: URL.createObjectURL(f), name: f.name, raw: f }] : []; });

/** Where an interview stands, from what's saved of it. */
export function stageOf(v: View | null): Talking["stage"] {
  if (!v) return "tell";
  const last = v.turns.at(-1);
  if (v.result) return "done";
  if (v.state === "submitted" || last?.kind === "closing") return "closing";
  if (last) return last.speaker === "person" ? "stuck" : "ask";
  if (v.artifacts.some((a) => a.leaks.length > 0 && a.decision === "none")) return "private";
  return v.artifacts.length ? "ready" : "tell";
}

export function useFlows(chat: Chat) {
  const router = useRouter();
  const { add, change, save, up } = chat;
  const [views, setViews] = useState<Record<string, View | null>>({}); // each interview in the thread, by id
  const [shots, setShots] = useState<Record<string, Shot | null>>({}); // each project's picture, by id
  const [talk, setTalk] = useState<Talking | null>(null);
  const [sign, setSign] = useState<Signing | null>(null);
  const [aim, setAim] = useState<GoalKind | null>(null);
  const [saving, setSaving] = useState("");
  const [facts, setFacts] = useState<SignFacts | null>(null); // who could sign, and what we know: from Torch's page
  const [ended, setEnded] = useState(0); // goes up when a step finishes, so the page can offer the next one
  const asked = useRef(new Set<string>());

  const shotFor = useCallback((id: string) => { if (!id || asked.current.has(`s${id}`)) return; asked.current.add(`s${id}`); void workShot(id).catch(() => null).then((s) => setShots((all) => ({ ...all, [id]: s }))); }, []);
  const viewFor = useCallback((id: string) => { if (!id || asked.current.has(`v${id}`)) return; asked.current.add(`v${id}`); void torchOpen({ id }).catch(() => null).then((v) => setViews((all) => ({ [id]: v, ...all }))); }, []);

  // ---------- the three questions ----------
  const at = useRef<Talking | null>(null);
  const put = (to: Partial<Talking>) => { if (!at.current) return; at.current = { ...at.current, ...to }; setTalk(at.current); };
  const idOf = (k: string) => chat.msgs.find((m) => m.key === k)?.talk ?? "";
  const idNow = useRef("");
  const see = (v?: View) => { if (!v) return; asked.current.add(`v${v.id}`); setViews((all) => ({ ...all, [v.id]: v })); put({ stage: stageOf(v) }); };

  const step = async (busy: string, sent: string, fn: () => Promise<Reply>) => {
    if (at.current?.busy) return false;
    put({ busy, sent, error: "" });
    const r = await fn().catch((): Reply => ({ ok: false, message: "We lost the connection. What you've sent is saved, so try that again." }));
    see(r.view);
    put({ busy: "", ...(r.ok ? { sent: "", error: "" } : { error: r.message ?? "Something went wrong. Try again." }) });
    if (at.current?.stage === "done") { save(); setEnded((x) => x + 1); router.refresh(); }
    return r.ok;
  };
  const begin = async (w: { id: string }): Promise<Reply> => {
    // Torch reads first, and what it found shows while it works out what to ask.
    const l = await torchLook(w).catch(() => null);
    if (l?.ok) put({ seen: l.noticed, at: 0, busy: "Working out what to ask" });
    return torchBegin(w);
  };
  const tell = (words: string, files: File[]) => step("Reading it", words, async () => {
    const t = at.current!;
    if (!t.field) return { ok: false, message: "Pick the field it's in first, so I ask the right things." };
    if (!idNow.current) {
      const made = await torchStartMine({ origin: "self_started", title: t.project.title.slice(0, 140), field: t.field, skills: [], described: t.secret });
      if (!made.ok) return made;
      idNow.current = made.id;
      change(t.key, { talk: made.id }); save(t.project.title);
    }
    const w = { id: idNow.current }, mine = [...t.files, ...files];
    // The files belong to the project; Torch looks at the ones it can open, unless the work is confidential.
    // With nothing just dropped, it looks at what's already there.
    if (!t.secret) {
      const s = mine.length ? null : shots[t.project.id] ?? (await workShot(t.project.id).catch(() => null));
      if (mine.length || s) put({ busy: `Looking at ${mine.length > 1 ? "your files" : mine[0]?.name ?? s!.name}` });
      for (const f of mine.length ? mine : await fetchWork(s && { file: s.name, src: s.src })) { const r = await sendFile(w, f); if (r.view) see(r.view); }
      if (files.length) await sendFiles(t.project.id, files, () => {}).catch(() => {});
    }
    const fd = new FormData(); fd.set("kind", "description"); fd.set("body", words.slice(0, 4000));
    const r = await torchAddArtifact(w, fd);
    return !r.ok || r.flagged ? r : begin(w);
  });
  const answer = (text: string) => step("Listening", text, async () => {
    const w = { id: idNow.current }, r = await torchAnswer(w, text);
    if (!r.ok || !r.done) return r;
    see(r.view); put({ busy: "Making your card", sent: "" });
    return torchSubmit(w);
  });
  const settle = (how: "edited" | "kept", text = "") => step("Reading it", text, async () => {
    const w = { id: idNow.current }, flagged = views[w.id]?.artifacts.find((a) => a.leaks.length && a.decision === "none");
    if (!flagged) return begin(w);
    const r = await torchResolveLeak(w, flagged.id, how, text);
    return r.ok && !r.view.artifacts.some((a) => a.leaks.length && a.decision === "none") ? begin(w) : r;
  });
  /** Three questions about one piece of work, here in the conversation. `id`: one they left partway. */
  const startTalk = async (project: Project, o: { files?: File[]; told?: string; field?: string; id?: string } = {}) => {
    setSign(null); setAim(null);
    const [m] = add({ role: "assistant", content: `Three questions about your own decisions on ${project.title}, and then your card.`, work: project.id, talk: o.id ?? "" });
    idNow.current = o.id ?? "";
    at.current = { key: m.key, project, field: o.field ?? "", secret: false, files: o.files ?? [], told: o.told ?? "", sent: "", busy: o.id ? "Finding where we were" : "", error: "", seen: [], at: 0, stage: "tell" };
    setTalk(at.current); shotFor(project.id);
    if (o.id) { const v = views[o.id] ?? (await torchOpen({ id: o.id }).catch(() => null)); see(v ?? undefined); put({ busy: "", ...(v ? {} : { error: "This one isn't open any more." }) }); return; }
    // They said plenty when they added it: Torch goes straight to its questions instead of asking for it again.
    if ((o.told ?? "").length >= ENOUGH && o.field) await tell(o.told!, []);
  };
  /** An interview in a conversation opened again: the box answers it if it isn't finished. */
  const resumeTalk = (m: Msg, v: View) => { if (at.current?.key === m.key) return; idNow.current = v.id; at.current = { key: m.key, project: { id: m.work ?? "", title: v.title }, field: v.field ?? "", secret: v.described_only, files: [], told: "", sent: "", busy: "", error: "", seen: [], at: 0, stage: stageOf(v) }; setTalk(at.current); };
  const v = talk ? views[idOf(talk.key)] ?? null : null;
  const going = !!talk && talk.busy === "Working out what to ask" && talk.seen.length > 1;
  useEffect(() => { if (!going) return; const t = setInterval(() => put({ at: Math.min((at.current?.at ?? 0) + 1, (at.current?.seen.length ?? 1) - 1) }), 1500); return () => clearInterval(t); }, [going]);
  // Closed while the card was being written: look again until it's there.
  const closing = talk?.stage === "closing" && !talk.busy && !talk.error;
  useEffect(() => {
    if (!closing) return;
    const t = setTimeout(() => void step("Making your card", "", () => torchSubmit({ id: idNow.current })), v?.state === "submitted" ? 5000 : 50);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing, v?.state]);

  // ---------- new work ----------
  const handed = useRef<{ id: string; files: File[]; told: string; field: string } | null>(null);
  /** The three questions about work that was just handed over, with what they already said. */
  const talkAbout = (project: Project) => { const h = handed.current?.id === project.id ? handed.current : null; void startTalk(project, h ? { files: h.files, told: h.told, field: h.field } : { field: fieldFor(project.title, facts?.field ?? null) }); };
  /** New work, saved as they said it, with its files; then Torch asks about it. */
  const addWork = async (text: string, files: File[], torch: boolean, field: string | null): Promise<string> => {
    const said = text.trim(), name = workName(said) || workName(files[0]?.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ") ?? "");
    if (!files.length && said.length < 3) return "Say a little more: what is it?";
    const [mine] = add({ role: "user", content: said || `Here's ${name}.`, shots: shotsOf(files) } as Msg);
    setSaving("Saving it");
    const r = await startProject(name, said).catch(() => ({ ok: false, message: "Couldn't save that. Check your connection.", id: undefined }));
    if (!r.ok || !r.id) { setSaving(""); change(mine.key, { failed: " " }); return r.message || "Couldn't save that. Try again."; }
    const failed = files.length ? await sendFiles(r.id, files, setSaving).catch(() => files.map((f) => f.name)) : [];
    if (torch) void goOver(r.id);
    setSaving(""); change(mine.key, { work: r.id });
    add({ role: "assistant", content: `**${name}** is saved in your projects.${failed.length ? ` ${failed.join(", ")} didn't upload, so add it again from the project.` : ""}`, work: r.id });
    save(name); router.refresh();
    // Torch goes over it first (components/torch/did): tidied, what to sign, where it fits. The three questions are one tap away.
    handed.current = { id: r.id, files, told: said, field: fieldFor(`${name} ${said}`, field) };
    if (!torch) setEnded((x) => x + 1);
    return "";
  };

  // ---------- who saw it ----------
  const putSign = (to: Partial<Signing>) => setSign((s) => s && { ...s, ...to });
  const say = (content: string, extra: Partial<Msg> = {}) => { add({ role: "assistant", content, ...extra }); };
  const mine = (content: string, extra: Partial<Msg> = {}) => { add({ role: "user", content, ...extra } as Msg); };
  const WHO = "Who saw it happen? Their name goes on it, not mine. Type their email: they get one page, and need no account.";
  /** `found`: a result Torch found in their words, and who they said saw it. Nothing is saved until they send it or keep it. */
  const startSign = (session: Exclude<FirstSessionStep, { step: "build" }>, facts: SignFacts, found?: { title: string; saw?: string }) => {
    setTalk(null); at.current = null; setAim(null); up.clear(); shotFor(session.project.id);
    const draft = session.step === "ask" ? session.milestone : null;
    const stage = !draft ? (found ? "proof" : "what") : draft.hasProof ? "who" : "proof";
    setSign({ ...facts, project: session.project, draft, stage, title: draft?.title ?? found?.title ?? "", saw: found?.saw ?? "", found: !!found, link: "", date: "", email: "", club: null, how: "", linkedin: "", busy: "", error: "" });
    if (found) { say(`Let's get “${found.title}” signed${found.saw ? ` by ${found.saw}` : ""}. First, something that shows it: a photo, a video or a link they can open. Nothing is saved or sent until you say so.`); save(session.project.title); return; }
    say(!draft ? `Let's get **${session.project.title}** signed. What's one thing that already happened? Small is fine, as long as someone saw it.` : draft.hasProof ? `You logged “${draft.title}”. ${WHO}` : `You logged “${draft.title}”. Show me something of it: a photo, a video or a link. They look at it before they sign.`);
    save(session.project.title);
  };
  const tookWhat = (title: string) => { mine(title); putSign({ title: title.trim().slice(0, 120), stage: "proof", error: "" }); say("Good. Now something that shows it: a photo, a video, or a link they can open."); };
  const tookProof = (o: { link?: string; shots?: Msg["shots"]; work?: string }) => {
    mine(o.link ?? (o.work ? "Use the picture on the project." : "Here it is."), { ...(o.work ? { work: o.work } : {}), ...(o.shots ? { shots: o.shots } : {}) });
    putSign({ link: o.link ?? "", stage: "who", error: "" }); say(sign?.saw ? `You said ${sign.saw} saw it. What's their email? They get one page, and need no account.` : WHO);
  };
  /** The picture already on the project, or a drawing of its 3D part, used as the proof. */
  const pictureMine = async () => {
    if (!sign) return;
    const s = shots[sign.project.id];
    if (!s) return putSign({ error: "I couldn't find a picture there. Add a photo or a link instead." });
    putSign({ busy: "Getting the picture", error: "" });
    const small = s.kind === "model" && readShot(s.src);
    const [f] = small ? [toFile(small, `${s.name}.png`)] : await fetchWork({ file: s.name, src: s.src });
    const ready = f && s.kind === "model" && !small ? await pictureOf(f) : f;
    const got = ready ? await up.add([ready]) : [];
    putSign({ busy: "" });
    if (!got.length) return putSign({ error: "I couldn't use that picture. Add a photo or a link instead." });
    tookProof({ work: sign.project.id });
  };
  const tookWho = (who: { email?: string; club?: Club }) => {
    if (who.club) { mine(who.club.name); putSign({ club: who.club, email: "", stage: "check", error: "" }); say(`${who.club.name}'s officers will see this. Send it?`); return; }
    mine(who.email!); putSign({ email: who.email!, club: null, stage: "how", error: "" }); say("How do they know your work?");
  };
  const CHECK = "This is what they'll see. Send it?";
  const tookHow = (how: string) => { const next = sign?.askLinkedin ? "linkedin" : "check"; mine(relation(how).replace(/^./, (c) => c.toUpperCase())); putSign({ how, stage: next, error: "" }); say(next === "check" ? CHECK : "One thing first: your LinkedIn link, so they know it's really you. Only the person signing sees it."); };
  const tookLinkedin = (linkedin: string) => { mine(linkedin); putSign({ linkedin, stage: "check", error: "" }); say(CHECK); };
  const finish = (words: string, project: string, pressed: string) => { setSign(null); mine(pressed); up.clear(); say(words, { work: project }); save(); setEnded((x) => x + 1); router.refresh(); };
  const form = (s: Signing, by: "vouch" | "club" | "later") => {
    const f = new FormData();
    for (const [k, x] of Object.entries({ projectId: s.project.id, verifyBy: by, communityId: by === "club" ? s.club?.id ?? "" : "", vouchEmail: by === "vouch" ? s.email.trim() : "", vouchRelationship: by === "vouch" ? s.how : "", title: s.title, detail: "", evidence: s.link, achievedOn: s.date || localDay(), showOnProfile: "on", ...(up.media.length ? { evidenceMedia: JSON.stringify(wireMedia(up.media).media) } : {}), ...(by === "vouch" && s.linkedin ? { linkedin: s.linkedin } : {}) })) f.set(k, x);
    return f;
  };
  /** The one press that sends it. */
  const sendSign = async () => {
    const s = sign;
    if (!s || s.busy) return;
    putSign({ busy: "Sending it", error: "" });
    const lost = { ok: false, message: "We lost the connection. Nothing was sent. Try again.", linkedin: undefined as boolean | undefined };
    let r: { ok: boolean; message: string; linkedin?: boolean };
    if (s.draft) {
      const shown = !s.link || s.draft.hasProof ? { ok: true, message: "" } : await addMilestoneEvidence(s.draft.id, s.link).catch(() => lost);
      r = shown.ok ? await requestVouch(s.draft.id, s.email.trim(), s.how, false, s.linkedin || undefined).catch(() => lost) : shown;
    } else r = await addMilestone({ ok: false, message: "" }, form(s, s.club ? "club" : "vouch")).catch(() => lost);
    if (r.linkedin) { putSign({ busy: "", stage: "linkedin", askLinkedin: true }); say("One thing first: your LinkedIn link, so they know it's really you. Only the person signing sees it."); return; }
    if (!r.ok) return putSign({ busy: "", error: r.message });
    if (s.found) void resultTaken(s.project.id);
    finish(s.club ? `Sent to **${s.club.name}**. I'll tell you when they verify it.` : `Asked **${s.email.trim()}** to sign “${s.title}”. I'll tell you when they answer.`, s.project.id, "Send it.");
  };
  const keepSign = async () => {
    const s = sign;
    if (!s || s.busy) return;
    if (s.draft || !s.title) { later("sign", s.project.id); setSign(null); say("Okay. It'll be here when you want it."); save(); setEnded((x) => x + 1); router.refresh(); return; }
    putSign({ busy: "Saving it", error: "" });
    const r = await (up.media.length ? addMilestone({ ok: false, message: "" }, form(s, "later")) : saveMilestoneDraft({ projectId: s.project.id, title: s.title, evidence: s.link, achievedOn: s.date || localDay() })).catch(() => ({ ok: false, message: "Couldn't save that. Try again." }));
    if (!r.ok) return putSign({ busy: "", error: r.message });
    if (s.found) void resultTaken(s.project.id);
    later("sign", s.project.id);
    finish("Saved as a draft. Nobody has been asked.", s.project.id, "Not yet.");
  };

  // ---------- where they're headed ----------
  const pickAim = (kind: GoalKind, label: string) => { setTalk(null); at.current = null; setSign(null); setAim(kind); mine(label); say("What should it be in?"); };
  const tookAim = async (target: string) => {
    if (!aim) return;
    mine(target); setSaving("Setting it");
    const r = await setGoal(aim, target, false).catch(() => ({ ok: false, message: "We lost the connection. Try again." }));
    setSaving("");
    if (!r.ok) { say(r.message); return; }
    setAim(null); say(`Set. I'll line your work up with **${target}**. Only you see it, and you can change it any time.`);
    save(); setEnded((x) => x + 1); router.refresh();
  };

  const reset = useCallback(() => { at.current = null; idNow.current = ""; setTalk(null); setSign(null); setAim(null); setSaving(""); }, []);

  // What the box is for right now.
  const err = (error: string) => put({ error });
  const takeFiles = async (files: File[]) => { const { ok, no } = await checkFiles(files); if (no.length) putSign({ error: notAdded(no) }); const got = ok.length ? await up.add(ok) : []; if (got.length) tookProof({ shots: shotsOf(ok) }); };
  const taker: Taker | null =
    talk && !talk.busy && talk.stage === "tell" ? { hint: talk.secret ? "Describe it, without the private parts" : "It kept failing, so I…", label: "The problem, and what you did", files: talk.secret ? undefined : "work", lock: { on: talk.secret, set: (secret) => put({ secret }) }, take: (t, files) => (t.length + talk.told.length < MIN_TOLD ? err("A little more: a sentence or two about what was wrong and what you did.") : void tell([talk.told, t].filter(Boolean).join("\n\n"), files)) }
    : talk && !talk.busy && talk.stage === "ask" ? { hint: "What you saw, what you tried, and why", label: "Your answer", take: (t) => (t.length < MIN_ANSWER ? err("Say a little more: a sentence or two.") : void answer(t)) }
    : talk && !talk.busy && talk.stage === "private" ? { hint: "The same thing, without the private part", label: "Your description, changed", start: v?.artifacts.find((a) => a.leaks.length && a.decision === "none")?.text, take: (t) => void settle("edited", t) }
    : talk?.busy ? { hint: "One moment…", label: "Your answer", take: () => {} }
    : sign?.stage === "what" ? { hint: "Say what happened, in a few words", label: "What happened", take: tookWhat }
    : sign?.stage === "proof" ? { hint: "Paste a link, or add a photo or video", label: "A link that shows it", files: "proof", take: (t, files) => { if (files.length) return void takeFiles(files); if (up.media.length && !t) return tookProof({}); if (isLink(t)) return tookProof({ link: t.trim() }); putSign({ error: "Paste a whole link, starting with https, or add a photo." }); } }
    : sign?.stage === "who" ? { hint: sign.student ? "professor@university.edu" : "coworker@company.com", label: "Their email", take: (t) => (isEmail(t) ? tookWho({ email: t.trim() }) : putSign({ error: "That doesn't look like an email. Check it and try again." })) }
    : sign?.stage === "linkedin" ? { hint: "linkedin.com/in/you", label: "Your LinkedIn profile", take: tookLinkedin }
    : aim ? { hint: GOAL_HELP[aim].examples.join(", "), label: "What it should be in", take: (t) => void tookAim(t.trim()) }
    : null;

  return { facts, setFacts, views, viewFor, shots, shotFor, talk, sign, aim, saving, ended, taker, talkAbout, startTalk, resumeTalk, setField: (field: string) => put({ field, error: "" }), settle, begin: () => void step("Reading it", "", () => begin({ id: idNow.current })), answer, card: () => void step("Making your card", "", () => torchSubmit({ id: idNow.current })), skipTalk: () => { if (talk) later("explain", talk.project.id); reset(); setEnded((x) => x + 1); router.refresh(); }, addWork, startSign, tookWhat, pictureMine, tookWho, tookHow, putSign, sendSign, keepSign, pickAim, reset };
}
const toFile = (data: string, name: string) => { const [head, body] = data.split(","); return new File([Uint8Array.from(atob(body), (c) => c.charCodeAt(0))], name, { type: /data:([^;]+)/.exec(head)?.[1] ?? "image/png" }); };
export type Flows = ReturnType<typeof useFlows>;
