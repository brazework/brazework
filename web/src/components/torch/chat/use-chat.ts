"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCopilot } from "@/components/copilot/use-copilot";
import { useProofUpload } from "@/components/projects/use-proof-upload";
import type { Preset } from "@/lib/copilot-presets";
import { deleteAllChats, deleteChat, listChats, loadChat, renameChat, saveChat, type ChatSummary, type SavedMsg } from "@/lib/copilot-chats";
import { splitNext } from "@/lib/copilot-text";
import { carryOnSteps, followsAfter, pickedFrom, type PageRef } from "@/lib/ember-bar";
import type { CardOutcome } from "@/lib/ember-thread";
import { usedMedia, wireMedia, type ProofMedia } from "@/lib/proof-media";
import { cardsFor, chatTitle, fromSaved, historyOf, savedOf, type Done, type TorchMsg } from "@/lib/torch-chat";
import type { Shot } from "@/lib/torch/work-shots";

// One conversation with Torch, wherever you are (2026-12-31): Torch's page and the box on every other page show this
// same one, so moving between them carries it along, even while an answer is still being written. It's saved as you go
// (lib/copilot-chats.ts). The steps that happen inside it (the three questions, asking someone to sign) are in flows.ts.

/** `shots`: what was just dropped in, shown from this device until the project's own copy is there. */
export type Msg = TorchMsg & { key: string; shots?: (Omit<Shot, "title"> & { raw?: File })[]; /** This question never got its answer. */ failed?: string };
export type AskHow = { tapped?: string; carry?: boolean; base?: Msg[]; preset?: Preset; talk?: boolean; page?: PageRef | null; media?: ProofMedia[]; shots?: Msg["shots"] };

let n = 0;
const key = () => `m${++n}`;
const live = (m: TorchMsg): Msg => ({ ...m, key: key() });

// Going between the people's app and the company's side changes the frame around the page: the conversation waits here.
let kept: { msgs: Msg[]; done: Done; id: string | null } | null = null;

export function useChat() {
  const router = useRouter();
  const { run, stop, busy, error, remaining } = useCopilot();
  const up = useProofUpload(); // photos and videos go with every message until a card that carries them is confirmed
  const [msgs, setMsgs] = useState<Msg[]>(() => kept?.msgs ?? []);
  const [done, setDone] = useState<Done>(() => kept?.done ?? {});
  const [chatId, setChatId] = useState<string | null>(() => kept?.id ?? null);
  const [list, setList] = useState<ChatSummary[] | null>(null);
  const [named, setNamed] = useState(""); // what it's about, when it started from a piece of work
  const [opening, setOpening] = useState("");
  const [follows, setFollows] = useState(0); // free follow-ups left, as this page guesses it (the database decides)
  const [carryPaid, setCarryPaid] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [asked, setAsked] = useState(0); // goes up with each thing said here, so the page knows the talk has moved on

  // The newest of each, for work that finishes later than the click that started it.
  const now = useRef({ msgs, done, id: chatId, scope: "", gen: 0, name: "" });
  const ids = useRef(new Map<number, string>());
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const put = useCallback((next: Msg[]) => { now.current.msgs = next; setMsgs(next); }, []);
  useEffect(() => () => { kept = { msgs: now.current.msgs, done: now.current.done, id: now.current.id }; }, []);
  useEffect(() => { if (now.current.id) ids.current.set(now.current.gen, now.current.id); }, []);

  /** Keep it as it stands. One save at a time, so a new conversation never becomes two. */
  const save = useCallback((name = "") => {
    const at = now.current, gen = at.gen;
    if (name && !at.name) { at.name = name; setNamed(name); }
    // A company's brief is about someone else's work, so nothing said there is kept.
    if (at.scope || !at.msgs.some((m) => m.role === "user")) return;
    const words = savedOf(at.msgs, at.done);
    saving.current = saving.current.then(async () => {
      const had = ids.current.get(gen) ?? null, r = await saveChat(had, words, at.name).catch(() => null);
      if (!r?.id) return;
      const id = r.id, title = r.title;
      ids.current.set(gen, id);
      setList((l) => l && [{ id, title, updated_at: new Date().toISOString() }, ...l.filter((c) => c.id !== id)]);
      if (now.current.gen !== gen) return;
      now.current.id = id; setChatId(id);
      if (window.location.pathname === "/copilot") window.history.replaceState(null, "", `/copilot?chat=${id}`);
    });
  }, []);

  const start = useCallback((to: { msgs: Msg[]; id: string | null; scope?: string }) => {
    now.current = { msgs: to.msgs, done: {}, id: to.id, scope: to.scope ?? "", gen: now.current.gen + 1, name: "" };
    setNamed("");
    if (to.id) ids.current.set(now.current.gen, to.id);
    setMsgs(to.msgs); setDone({}); setChatId(to.id); setCarryPaid([]); setNotice(""); setFollows(0);
  }, []);
  const fresh = useCallback((scope = "") => {
    stop(); up.clear(); start({ msgs: [], id: null, scope });
    if (window.location.pathname === "/copilot") window.history.replaceState(null, "", "/copilot");
  }, [stop, up, start]);
  /** Show a saved conversation. */
  const adopt = useCallback((c: { id: string; messages: SavedMsg[] }) => start({ msgs: c.messages.map((m) => live(fromSaved(m))), id: c.id }), [start]);
  const open = async (id: string) => {
    if (id === now.current.id) return true;
    stop(); setOpening(id);
    const c = await loadChat(id).catch(() => null);
    setOpening("");
    if (!c) { setList((l) => l && l.filter((x) => x.id !== id)); return false; }
    up.clear(); adopt(c);
    if (window.location.pathname === "/copilot") window.history.replaceState(null, "", `/copilot?chat=${id}`);
    return true;
  };
  const refreshList = useCallback(() => { void listChats().then(setList).catch(() => null); }, []);

  /** Something said here without asking Claude: a step of the way, in Torch's words or theirs. */
  const add = useCallback((...more: TorchMsg[]): Msg[] => {
    const made = more.map((m) => ({ ...live(m), ...("shots" in m ? { shots: (m as Msg).shots } : {}) }));
    put([...now.current.msgs, ...made]); setAsked((x) => x + 1);
    return made;
  }, [put]);
  const change = useCallback((k: string, to: Partial<Msg>) => put(now.current.msgs.map((m) => (m.key === k ? { ...m, ...to } : m))), [put]);

  const ask = async (text: string, how: AskHow = {}) => {
    const q = text.trim(), carry = !!how.carry;
    if ((!q && !carry) || busy) return;
    const scope = how.page?.kind === "brief" ? how.page.id : "";
    if (scope !== now.current.scope) { if (now.current.msgs.length) start({ msgs: [], id: null, scope }); else now.current.scope = scope; }
    const was = now.current.msgs, base = (how.base ?? was).filter((m) => !m.failed);
    const before = base.map((m, i) => (i === base.length - 1 && m.choice ? { ...m, choice: pickedFrom(m.choice, how.tapped) } : m));
    const media = how.media ?? up.media;
    const said: Msg = { ...live({ role: "user", content: q, ...(carry ? { follow: true } : {}), ...(!before.length && how.page && !scope ? { about: how.page } : {}) }), ...(how.shots ? { shots: how.shots } : {}) };
    let last: Msg = live({ role: "assistant", content: "" });
    put([...before, said, last]);
    setAsked((x) => x + 1); setCarryPaid([]); setNotice("");
    const gen = now.current.gen;
    let refused = false;
    await run({ task: "ask", input: q, preset: how.preset, page: how.page ?? undefined, history: historyOf(before, now.current.done), choices: true, ...(how.talk ? { talk: true } : {}), ...wireMedia(media), ...(carry ? { follow: true } : {}) }, (full, tools, proposals, segments, choice, reads) => {
      const { text: body, next } = splitNext(full);
      last = { ...last, content: body, tools, proposals, segments, reads, files: media.length, next, ...(choice ? { choice: { options: choice.options } } : {}) };
      if (now.current.gen === gen) put([...before, said, last]);
    }, { onRefused: () => { refused = true; } });
    if (now.current.gen !== gen) return;
    if (refused) {
      // No free follow-up left: back as it was, and the next step is offered for a credit.
      put(was); setFollows(0);
      const answer = was.at(-1);
      if (!q && answer) setCarryPaid(carryOnSteps(cardsFor(answer, now.current.done)));
      else setNotice("Torch's free follow-ups for that question are used up, so answering now takes a credit.");
      return;
    }
    if (!last.content && !last.proposals?.length) { put([...before, { ...said, failed: q || " " }]); return; }
    setFollows((f) => followsAfter(f, carry, false));
    save();
  };
  const retry = () => { const m = now.current.msgs.at(-1); if (m?.failed) void ask(m.content, { base: now.current.msgs.slice(0, -1), talk: true, carry: m.follow, shots: m.shots }); };

  // Torch carries on after a yes (docs/superpowers/specs/2026-11-26-ember-follow-through-design.md, part 3): a card
  // confirmed with a next step sets a follow turn going. Free, up to 3 after each ask.
  const [pending, setPending] = useState<{ id: string; n: number } | null>(null);
  const followed = useRef(0);
  const onOutcome = (id: string, o: CardOutcome, settled: boolean) => {
    now.current.done = { ...now.current.done, [id]: o };
    setDone(now.current.done);
    if (settled && usedMedia(o)) up.clear();
    if (settled && o.state === "confirmed") router.refresh();
    if (settled && o.state === "confirmed" && o.then) setPending((p) => ({ id, n: (p?.n ?? 0) + 1 }));
    if (!busy) save(); // a draft confirmed or dismissed never shows as waiting again
  };
  useEffect(() => {
    if (!pending || pending.n === followed.current || busy) return;
    if (!now.current.msgs.at(-1)?.proposals?.some((p) => p.id === pending.id)) return;
    // Marked when it's sent, not when it's scheduled: in development React runs an effect twice.
    const t = setTimeout(() => { followed.current = pending.n; void ask("", { carry: true, talk: true }); }, 0);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  const remove = async (id: string) => { setList((l) => l && l.filter((c) => c.id !== id)); if (id === now.current.id) fresh(); await deleteChat(id); };
  const removeAll = async () => { if ((await deleteAllChats()).ok) { setList([]); fresh(); } };
  const rename = async (id: string, title: string) => {
    const was = list;
    setList((l) => l && l.map((c) => (c.id === id ? { ...c, title } : c)));
    if (!(await renameChat(id, title).catch(() => ({ ok: false }))).ok) setList(was);
  };
  const title = (chatId && list?.find((c) => c.id === chatId)?.title) || named || (msgs.some((m) => m.role === "user") ? chatTitle(msgs.find((m) => m.role === "user")?.content ?? "") : "");

  return { msgs, done, chatId, title, list, setList, refreshList, opening, busy, error, remaining, follows, carryPaid, notice, asked, up, stop, ask, retry, add, change, save, fresh, open, adopt, remove, removeAll, rename, onOutcome };
}
export type Chat = ReturnType<typeof useChat>;
