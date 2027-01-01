"use client";
import { forgetMemory, type Memory } from "@/lib/ember-memory";
import { Check, ChevronRight, Loader2, Monitor, Moon, Plug, Sun } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Button, Field, inputCls } from "@/components/ui";
import { startTour } from "@/components/tour/tour-mount";
import { ALL_TOPICS, FIELDS, TOPICS, cn, type Profile } from "@/lib/forge";
import { LINKEDIN_PLACEHOLDER, LINKEDIN_PRIVATE, LINKEDIN_WHY } from "@/lib/linkedin";
import { gradYearOptions } from "@/lib/profile-meta";
import { deleteAllChats } from "@/lib/copilot-chats";
import { changePassword, deleteAccount, saveDraftReminder, saveUnsignedReminder, saveEmailAlerts, saveEmailPrefs, saveMessageSettings, saveProfileSettings, type SettingsState, unblockPerson } from "@/lib/settings";
import { saidSaved } from "@/lib/saved-note";
import { setFindable } from "@/lib/matching-actions";
import { submitWithoutReset } from "@/lib/submit";

const init: SettingsState = { ok: false, message: "" };

function Status({ state }: { state: SettingsState }) {
  if (!state.message) return null;
  return <p role={state.ok ? "status" : "alert"} className={cn("text-sm", state.ok ? "text-ok" : "text-danger")}>{state.message}</p>;
}

// gradYear: undefined until supabase/grad-year.sql has run (the field stays hidden); null = not set.
// canSwitch: Studying or working can be changed (supabase/account-type.sql has run).
// linkedin: the member's own LinkedIn link; undefined until supabase/linkedin-required.sql has run
// (the field stays hidden). A working account needs one to ask someone to sign; the link is private.
export function ProfileSettings({ profile, gradYear, canSwitch = false, linkedin, linkedinPublic }: { profile: Profile; gradYear?: number | null; canSwitch?: boolean; linkedin?: string; linkedinPublic?: boolean }) {
  const [state, setState] = useState<SettingsState>(init), [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null), kept = useRef<FormData | null>(null), late = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => { kept.current = form.current && new FormData(form.current); return () => clearTimeout(late.current); }, []);
  const same = (a: FormData, b: FormData) => JSON.stringify([...a.entries()]) === JSON.stringify([...b.entries()]);
  // Kept as you go: typing waits for a pause, a choice doesn't. What was there before comes back with Undo.
  const keep = (undoing = false) => {
    clearTimeout(late.current);
    const f = form.current, was = kept.current;
    if (!f || !was) return;
    const now = new FormData(f);
    if (same(now, was)) return;
    if (now.getAll("interests").length < 3) return setState({ ok: false, message: "Pick at least 3 interests. Nothing is saved until you do." });
    start(async () => {
      const r = await saveProfileSettings(init, now);
      setState(r.ok ? init : r);
      if (!r.ok) return;
      // What's stored now is what the next change is compared with.
      for (const [to, from] of [["account_type_was", "account_type"], ["linkedin_was", "linkedin"], ["linkedin_public_was", "linkedin_public"]]) { const el = f.elements.namedItem(to); if (el instanceof HTMLInputElement) el.value = String(now.get(from) ?? ""); }
      kept.current = new FormData(f);
      saidSaved(undoing ? "Put back" : "Saved", undoing ? undefined : () => back(was));
    });
  };
  const back = (was: FormData) => {
    const f = form.current;
    if (!f) return;
    for (const el of Array.from(f.elements)) {
      if (el instanceof HTMLInputElement && el.type === "radio") el.checked = was.get(el.name) === el.value;
      else if (el instanceof HTMLInputElement && el.type === "checkbox") el.checked = was.get(el.name) === "on";
      else if ((el instanceof HTMLInputElement && el.type !== "hidden") || el instanceof HTMLSelectElement) { if (el.name) el.value = String(was.get(el.name) ?? ""); }
    }
    setPicked(was.getAll("interests").map(String));
    setTimeout(() => keep(true), 0);
  };
  // Only current topics count (renamed or retired ones would be invisible yet still submitted).
  const [picked, setPicked] = useState<string[]>((profile.interests ?? []).filter((t) => ALL_TOPICS.includes(t)));
  const fieldKnown = FIELDS.includes(profile.field);
  const [group, setGroup] = useState<string>(TOPICS.find((t) => t.name === profile.field)?.name ?? TOPICS[0].name);
  const topics = TOPICS.find((t) => t.name === group)?.topics ?? [];
  return (
    <form ref={form} onSubmit={(e) => { e.preventDefault(); keep(); }} onBlur={() => keep()} onChange={(e) => { clearTimeout(late.current); const quick = e.target instanceof HTMLSelectElement || (e.target instanceof HTMLInputElement && ["radio", "checkbox"].includes(e.target.type)); late.current = setTimeout(() => keep(), quick ? 0 : 1200); }} aria-busy={pending || undefined} className="flex flex-col gap-5">
      {picked.map((t) => <input key={t} type="hidden" name="interests" value={t} />)}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="First name"><input name="first_name" defaultValue={profile.first_name} maxLength={80} className={inputCls} /></Field>
        <Field label="Last name"><input name="last_name" defaultValue={profile.last_name} maxLength={80} className={inputCls} /></Field>
      </div>
      <Field label="Headline"><input name="headline" defaultValue={profile.headline} maxLength={200} className={inputCls} /></Field>
      {canSwitch && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-text-2">Right now you&apos;re</legend>
          <input type="hidden" name="account_type_was" value={profile.account_type} />
          <div className="grid grid-cols-2 gap-2 sm:max-w-sm">
            {([["student", "Studying"], ["professional", "Working"]] as const).map(([v, label]) => (
              <label key={v} className="flex h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3.5 text-sm transition hover:bg-hover has-[:checked]:border-text has-[:checked]:text-text">
                <input type="radio" name="account_type" value={v} defaultChecked={profile.account_type === v} className="size-4 accent-accent" />{label}
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted">Finished school? Pick Working. Your record and signatures stay as they are.</p>
        </fieldset>
      )}
      {linkedin !== undefined && (
        <Field label="LinkedIn profile" hint={`${LINKEDIN_WHY} ${LINKEDIN_PRIVATE}`}>
          <input type="hidden" name="linkedin_was" value={linkedin} />
          <input name="linkedin" type="text" inputMode="url" autoComplete="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={200} defaultValue={linkedin} placeholder={LINKEDIN_PLACEHOLDER} className={inputCls} />
          {linkedinPublic !== undefined && (
            <label className="mt-2 flex items-center gap-2 text-sm text-text-2">
              <input type="hidden" name="linkedin_public_was" value={linkedinPublic ? "on" : ""} />
              <input type="checkbox" name="linkedin_public" defaultChecked={linkedinPublic} className="size-4 accent-accent" />
              Show it on my profile
            </label>
          )}
        </Field>
      )}
      <Field label="Field"><select name="field" defaultValue={fieldKnown ? profile.field : ""} className={inputCls}>{!fieldKnown && <option value="" disabled>Pick your field</option>}{FIELDS.map((f) => <option key={f}>{f}</option>)}</select></Field>
      {gradYear !== undefined && (
        <Field label="Graduation year" optional hint="Companies on Find builders can filter by class year.">
          <select name="grad_year" defaultValue={gradYear ?? ""} aria-label="Graduation year" className={inputCls}>
            <option value="">Not set</option>
            {gradYearOptions().map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </Field>
      )}
      <div className="border-t border-line pt-5">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <span className="font-medium text-text-2">Interests</span>
          <span className={cn("font-mono text-xs", picked.length >= 3 ? "text-faint" : "text-danger")}>{picked.length} picked · at least 3</span>
        </div>
        <div className="no-scrollbar -mx-1 mb-3 flex gap-1 overflow-x-auto px-1">
          {TOPICS.map((t) => <button key={t.name} type="button" aria-pressed={group === t.name} onClick={() => setGroup(t.name)} className="shrink-0 rounded-full px-3 py-1 text-xs whitespace-nowrap text-muted max-md:min-h-10 max-md:px-4 max-md:text-[13px] transition aria-pressed:bg-raised aria-pressed:text-text">{t.name}</button>)}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {topics.map((t) => {
            const on = picked.includes(t);
            return (
              <button key={t} type="button" aria-pressed={on} onClick={() => { setPicked((p) => (on ? p.filter((x) => x !== t) : [...p, t])); clearTimeout(late.current); late.current = setTimeout(() => keep(), 900); }} className={cn("inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-sm transition", on ? "border-text text-text" : "border-line text-muted hover:text-text")}>
                {on && <Check className="size-3.5" />} {t}
              </button>
            );
          })}
        </div>
      </div>
      <Status state={state} />
    </form>
  );
}

type Choice = "light" | "dark" | "system";
const read = (): Choice => {
  const t = document.documentElement.dataset.theme;
  return t === "light" || t === "dark" ? t : "system";
};
const sub = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
};

function applyTheme(c: Choice) {
  const root = document.documentElement;
  try {
    // System is saved as its own choice: with nothing saved, every screen starts light (app/layout.tsx).
    if (c === "system") { root.removeAttribute("data-theme"); localStorage.setItem("forge-theme", "system"); }
    else { root.setAttribute("data-theme", c); localStorage.setItem("forge-theme", c); }
  } catch {}
}

// One Brazework theme, in light and dark (redesign 2026-11). The colour skins (Blueprint, Fire,
// Aurora, Emerald) are gone: colour in the app means proof, so the chrome stays ink on paper.
// Same storage as the header toggle: html[data-theme] + localStorage "forge-theme"; System leaves
// data-theme off and saves "system", so the device decides.
export function AppearanceSettings() {
  const choice = useSyncExternalStore(sub, read, () => "system" as Choice);
  const opts: [Choice, string, typeof Sun, string][] = [
    ["system", "System", Monitor, "Follows your device"],
    ["light", "Light", Sun, "Paper and ink"],
    ["dark", "Dark", Moon, "Graphite"],
  ];
  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {opts.map(([id, label, Icon, hint]) => (
        <button key={id} role="radio" aria-checked={choice === id} onClick={() => applyTheme(id)}
          className="group overflow-hidden rounded-xl border border-line bg-surface text-left transition hover:border-line-strong aria-checked:border-text aria-checked:ring-1 aria-checked:ring-text">
          {/* A small preview of the theme: page, sidebar, a card and a primary button. */}
          <div aria-hidden="true" className="flex h-20 gap-1.5 p-2.5" style={{ background: id === "dark" ? "#0b0c0e" : id === "light" ? "#f7f7f5" : "linear-gradient(90deg, #f7f7f5 50%, #0b0c0e 50%)" }}>
            <div className="w-1/4 rounded-md" style={{ background: id === "dark" ? "#17181c" : "#efefec", opacity: id === "system" ? 0.9 : 1 }} />
            <div className="flex-1 rounded-md p-2" style={{ background: id === "dark" ? "#131418" : "#ffffff", boxShadow: "0 0 0 1px rgba(127,127,127,0.18)" }}>
              <div className="h-1.5 w-2/3 rounded-full" style={{ background: id === "dark" ? "#3a3b42" : "#d4d4cf" }} />
              <div className="mt-1.5 h-1.5 w-1/2 rounded-full" style={{ background: id === "dark" ? "#2a2b31" : "#e5e5e1" }} />
              <div className="mt-2.5 h-3 w-10 rounded-full" style={{ background: id === "dark" ? "#f4f4f5" : "#0f1012" }} />
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-2.5 text-sm">
            <Icon className="size-4 text-muted" />
            <span className="font-medium">{label}</span>
            <span className="ml-auto text-xs text-faint">{choice === id ? <Check className="size-3.5 text-text" /> : hint}</span>
          </div>
        </button>
      ))}
    </div>
  );
}

export function MessagingSettings({ requestsOn, who }: { requestsOn: boolean; who: "everyone" | "communities" | "connections" }) {
  const [on, setOn] = useState(requestsOn);
  const [w, setW] = useState(who);
  const [msg, setMsg] = useState<SettingsState>(init);
  const [pending, start] = useTransition();
  const save = (nextOn: boolean, nextWho: typeof w, undoing = false) => { const was = { on, w }; setOn(nextOn); setW(nextWho); start(async () => { const r = await saveMessageSettings(nextOn, nextWho); setMsg(r.ok ? init : r); if (r.ok) saidSaved(undoing ? "Put back" : "Saved", undoing ? undefined : () => save(was.on, was.w, true)); else { setOn(was.on); setW(was.w); } }); };
  const whoOpts: [typeof w, string][] = [["everyone", "Anyone on Brazework"], ["communities", "Connections and people in your clubs"], ["connections", "Connections only"]];
  return (
    <div className="flex flex-col gap-5">
      <label className="st-row">
        <span><b>Message requests</b><span>Messages from people you&apos;re not connected with wait in a separate Requests tab.</span></span>
        <input type="checkbox" role="switch" checked={on} disabled={pending} onChange={(e) => save(e.target.checked, w)} />
      </label>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Who can send you a request</legend>
        <div className="flex flex-col gap-2">
          {whoOpts.map(([id, label]) => (
            <label key={id} className="flex items-center gap-3 rounded-2xl border border-line px-4 py-3 text-sm has-checked:border-text">
              <input type="radio" name="who" checked={w === id} disabled={pending} onChange={() => save(on, id)} className="accent-[var(--text)]" /> {label}
            </label>
          ))}
        </div>
      </fieldset>
      <Status state={msg} />
    </div>
  );
}

export function BlockedList({ people }: { people: { id: string; name: string }[] }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string[]>([]);
  const shown = people.filter((p) => !done.includes(p.id));
  if (!shown.length) return <p className="text-sm text-muted">You haven&apos;t blocked anyone. Blocking from a message request stops that person from messaging you.</p>;
  return (
    <ul className="divide-y divide-line">
      {shown.map((p) => (
        <li key={p.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
          <span className="text-sm">{p.name}</span>
          <button disabled={pending} onClick={() => start(async () => { const r = await unblockPerson(p.id); if (r.ok) setDone((d) => [...d, p.id]); })} className="inline-flex h-9 items-center rounded-lg border border-line px-4 text-sm transition hover:bg-hover">Unblock</button>
        </li>
      ))}
    </ul>
  );
}

export function HelpSettings() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted">Take the one-minute tour of Brazework again.</p>
      <Button variant="outline" onClick={startTour}>Take the tour</Button>
    </div>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, init);
  return (
    <form onSubmit={submitWithoutReset(action)} className="mt-5 flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="New password"><input name="password" type="password" autoComplete="new-password" minLength={8} className={inputCls} /></Field>
        <Field label="Confirm"><input name="confirm" type="password" autoComplete="new-password" minLength={8} className={inputCls} /></Field>
      </div>
      <Status state={state} />
      <Button type="submit" variant="outline" disabled={pending} className="self-start">{pending && <Loader2 className="size-4 animate-spin" />} Change password</Button>
    </form>
  );
}

// What Torch can and can't see, and deleting your chats with it (supabase/copilot-chats.sql).
export function EmberSettings({ saving, chats, memories }: { saving: boolean; chats: number; memories?: Memory[] }) {
  const [left, setLeft] = useState(chats);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="space-y-4 text-sm leading-relaxed text-text-2">
      <ul className="space-y-2">
        <li><strong className="font-medium text-text">What Torch reads:</strong> your profile, clubs and projects, and what any member can see on Brazework (clubs, events, people, posts), plus public GitHub when you ask about a repo.</li>
        <li><strong className="font-medium text-text">What it never reads:</strong> your direct messages. In a group chat it reads recent messages only when someone there asks @Torch or taps Catch me up.</li>
        <li><strong className="font-medium text-text">What it does on its own:</strong> nothing. It prepares cards; posting, joining, RSVPing or messaging happens only when you confirm.</li>
        <li><strong className="font-medium text-text">Your chats:</strong> {saving ? "private to you, and deleted 180 days after you last use them. A thumbs up or down sends only that question and answer to the Brazework team." : "not kept after you leave the page."}</li>
      </ul>
      {memories && <EmberMemories initial={memories} />}
      {saving && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <span className="text-muted">{left ? `${left} saved ${left === 1 ? "chat" : "chats"}` : "No saved chats"}</span>
          <button type="button" disabled={!left || pending} onClick={() => { if (!confirm("Delete all your Torch chats? This can't be undone.")) return; start(async () => { const r = await deleteAllChats(); setMsg(r.ok ? "All your Torch chats are deleted." : r.message); if (r.ok) setLeft(0); }); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 font-medium text-text transition hover:border-danger hover:text-danger disabled:opacity-40">
            {pending && <Loader2 className="size-4 animate-spin" />} Delete all Torch chats
          </button>
          {msg && <p role="status" className="w-full text-xs text-muted">{msg}</p>}
        </div>
      )}
    </div>
  );
}

// Settings → AI tools: the way into Settings → Your tools (Linear FIX-78), with how many are connected.
export function AiToolsSettings({ connected, total }: { connected: number; total: number }) {
  return (
    <Link href="/settings/tools" className="group -m-2 flex items-center gap-4 rounded-2xl p-2 transition hover:bg-hover">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-text text-surface"><Plug className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">Connect Claude Code, Cursor, Codex…</span>
        <span className="block text-sm text-muted">{total ? `${connected} of ${total} ${total === 1 ? "tool" : "tools"} connected` : "Let the AI tool you already use draft updates for your record."}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-text" />
    </Link>
  );
}


// Your data: download it all. Deleting your account sits apart, last.
export function DownloadData() {
  return <><a href="/api/export" download className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-medium transition hover:bg-hover">Download my data</a>
    <p className="mt-2 text-sm text-muted">A JSON file with your profile, posts, replies, projects, milestones, messages you sent, clubs, follows and saved posts, plus links to your files. Brazework never pulls records from your school. <Link href="/privacy" className="underline hover:text-text">How Brazework handles your data</Link></p></>;
}
export function DeleteAccount() {
  const router = useRouter();
  const [confirm, setConfirm] = useState("");
  const [state, setState] = useState<SettingsState>({ ok: false, message: "" });
  const [pending, start] = useTransition();
  return (
      <form onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await deleteAccount(confirm); setState(r); if (r.ok) { router.replace("/"); router.refresh(); } }); }}>
        <p className="text-sm text-muted">Deletes your profile, posts, replies, projects, milestones and messages, and your uploaded files. Verification records keep only an anonymous entry. Clubs you run with other members need a new owner first (Hand off). This can&apos;t be undone.</p>
        <label className="mt-3 block text-xs text-muted" htmlFor="delete-confirm">Type DELETE to confirm</label>
        <div className="mt-1 flex flex-wrap gap-2">
          <input id="delete-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" className="h-10 w-40 rounded-lg border border-line bg-surface-2 px-3 text-sm" />
          <button type="submit" disabled={confirm !== "DELETE" || pending} className="h-10 rounded-lg bg-danger px-4 text-sm font-medium text-white disabled:opacity-40">{pending ? "Deleting…" : "Delete my account"}</button>
        </div>
        {state.message && <p role="status" className={state.ok ? "mt-2 text-sm text-ok" : "mt-2 text-sm text-danger"}>{state.message}</p>}
      </form>
  );
}

export type EmailAlerts = { messages: boolean; requests: boolean; comments: boolean };

const ALERT_KINDS: { key: keyof EmailAlerts; title: string; desc: string }[] = [
  { key: "messages", title: "New messages", desc: "When someone messages you and you haven't read it yet." },
  { key: "requests", title: "Connection requests", desc: "When someone wants to connect." },
  { key: "comments", title: "Comments on your posts", desc: "When someone comments on something you posted." },
];

export function EmailSettings({ weekly, alerts, dailyDrafts, unsignedWeekly }: { weekly: boolean; alerts?: EmailAlerts; dailyDrafts?: boolean; unsignedWeekly?: boolean }) {
  const [kinds, setKinds] = useState<EmailAlerts | undefined>(alerts);
  const alert = (key: keyof EmailAlerts) => async (v: boolean) => { const next = { ...kinds!, [key]: v }; setKinds(next); return saveEmailAlerts(next); };
  return (
    <div>
      <SwitchRow id="email-weekly" on={weekly} save={saveEmailPrefs} title="Your week, by email" desc="Once a week: what's waiting on you and what happened in your clubs. Never sent when there's nothing to say." />
      {unsignedWeekly !== undefined && <SwitchRow id="email-unsigned-weekly" on={unsignedWeekly} save={saveUnsignedReminder} title="Not signed yet, weekly" desc="Once a week, when a result you logged a few days ago still has no one asked to sign it. Never sent when there's nothing waiting." />}
      {kinds && ALERT_KINDS.map((k) => <SwitchRow key={k.key} id={`email-alert-${k.key}`} on={kinds[k.key]} save={alert(k.key)} title={k.title} desc={`${k.desc} At most one email an hour.`} />)}
      {dailyDrafts !== undefined && <SwitchRow id="email-daily-drafts" on={dailyDrafts} save={saveDraftReminder} title="Drafts from your tools, daily" desc="Once a day, when your connected tools left something new for your record. Only counts and tool names, never what a draft says. Off unless you turn it on." />}
    </div>
  );
}

/** One switch: kept the moment it's flipped, back again if it couldn't be, and undone from the note. */
function SwitchRow({ id, on: start_, save, title, desc, big }: { id: string; on: boolean; save: (v: boolean) => Promise<{ ok: boolean; message: string }>; title: string; desc: string; big?: boolean }) {
  const [on, setOn] = useState(start_), [bad, setBad] = useState(""), [pending, start] = useTransition();
  const flip = (v: boolean, undoing = false) => { setOn(v); setBad(""); start(async () => { const r = await save(v).catch(() => ({ ok: false, message: "That didn't save. Check your connection." })); if (!r.ok) { setOn(!v); setBad(r.message); } else saidSaved(undoing ? "Put back" : r.message || "Saved", undoing ? undefined : () => flip(!v, true)); }); };
  return <label className="st-row" htmlFor={id}><span><b className={big ? "st-big" : undefined}>{title}</b><span>{desc}</span>{bad && <span role="alert" className="text-danger!">{bad}</span>}</span><input id={id} type="checkbox" role="switch" checked={on} disabled={pending} onChange={(e) => flip(e.target.checked)} /></label>;
}

/** The one switch for companies finding you (supabase/matches.sql). */
export function FindableSetting({ on, address }: { on: boolean; address: string }) {
  return <><SwitchRow id="findable" big on={on} save={setFindable} title="Companies can find you" desc="Verified companies read your signed public results when your work fits what they need. They learn your name, photo, headline and email only when you say yes to them." /><Link href={address} className="st-sees">See what a company sees</Link></>;
}

// What Torch remembers (supabase/ember-memory.sql): every item, in the member's words, each with Forget.
function EmberMemories({ initial }: { initial: Memory[] }) {
  const [items, setItems] = useState(initial);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="border-t border-line pt-4">
      <p className="font-medium text-text">What Torch remembers</p>
      <p className="mt-0.5 text-xs text-muted">Only what you said yes to on a card. Only you can see it, and Torch uses it in your next chats.</p>
      {items.length ? (
        <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
          {items.map((m) => (
            <li key={m.id} className="flex items-start gap-3 px-3 py-2.5">
              <span className="min-w-0 flex-1 text-text">&ldquo;{m.body}&rdquo;</span>
              <button type="button" disabled={pending} onClick={() => start(async () => { const r = await forgetMemory(m.id); if (r.ok) setItems((xs) => xs.filter((x) => x.id !== m.id)); setMsg(r.message); })}
                className="shrink-0 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-text-2 transition hover:border-line-strong hover:text-text disabled:opacity-50">Forget</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-2.5 text-xs text-muted">Nothing yet. When you tell Torch something worth keeping, it offers to remember it.</p>
      )}
      {msg && <p role="status" className="mt-2 text-xs text-muted">{msg}</p>}
    </div>
  );
}
