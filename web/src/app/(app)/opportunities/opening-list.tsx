"use client";
import { ArrowUpRight, Check, Loader2, MessageSquare, Send } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Celebrate } from "@/components/app/celebrate";
import { Seal } from "@/components/app/verified-seal";
import { Ember } from "@/components/ember/ember";
import { cn, timeAgo } from "@/lib/forge";
import { sendProof, takeBackProof } from "@/lib/opportunity-actions";
import type { BrainFact } from "@/lib/record-brain";
import { KIND_LABEL, MAX_NOTE, STATE_LINE, proofIds, shown, type OpenRole, type RoleMatch } from "@/lib/role-match";

// The openings, each as what the company needs with your proof (or a gap) beside every need. Sending is one
// step in the card: Torch's note, the results that go with it, and Send.
type Item = { role: OpenRole; match: RoleMatch };
const ink = "btn-ink inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium disabled:opacity-50";
const quiet = "inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] text-muted transition hover:bg-hover hover:text-text";
const getSigned = (need: string, role: OpenRole, next: string) => `/copilot?q=${encodeURIComponent(`${role.org_name} needs ${need} for ${role.title}, and nothing signed on my record shows it yet.${next ? ` You suggested: ${next}` : ""} Help me get that signed.`)}`;

export function OpeningList({ items, facts, read, torch }: { items: Item[]; facts: BrainFact[]; read: boolean; torch: boolean }) {
  const router = useRouter();
  const [reading, setReading] = useState(read);
  const began = useRef(false);
  // The signed work or the openings changed since Torch last read them: it reads them now, once.
  useEffect(() => {
    if (!read || began.current) return;
    began.current = true;
    fetch("/api/opportunities/match", { method: "POST" }).then((r) => r.json()).then((v) => { if (v?.changed) router.refresh(); }).catch(() => {}).finally(() => setReading(false));
  }, [read, router]);
  if (!items.length) return (
    <section className="mt-8 rounded-3xl border border-line bg-surface px-6 py-8 sm:px-8">
      <h2 className="text-xl font-medium tracking-[-0.02em]">No openings yet</h2>
      <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-muted">When a company lists one, Torch checks it against your signed work the next time you&apos;re here. {facts.length ? "One more signed result is one more thing you can answer with." : "Get a first result signed, and you'll have something to answer with."}</p>
      <Link href={torch ? `/copilot?q=${encodeURIComponent("What should I get signed next?")}` : "/projects"} className={cn(ink, "mt-5")}><Ember size={18} /> Plan what to get signed next</Link>
    </section>
  );
  return (
    <section aria-label="Openings" className="mt-8">
      <div role="status" className={cn("mb-4 items-center gap-2.5 text-[15px] text-text-2", reading ? "flex" : "sr-only")}>{reading && <><Ember size={24} mood="thinking" /> Torch is reading your {facts.length} signed {facts.length === 1 ? "result" : "results"} against {items.length} {items.length === 1 ? "opening" : "openings"}</>}</div>
      <ul className="flex flex-col gap-5">{items.map((x) => <Opening key={x.role.id} {...x} facts={facts} />)}</ul>
    </section>
  );
}

function Opening({ role, match, facts }: Item & { facts: BrainFact[] }) {
  const by = new Map(facts.map((f) => [f.id, f]));
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [picks, setPicks] = useState<string[] | null>(null);
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const n = shown(match), total = match.needs.length, state = role.my_state;
  const chosen = picks ?? proofIds(match);
  const gap = match.needs.find((x) => !x.results.length);
  const send = () => start(async () => {
    const r = await sendProof(role.id, note ?? match.note, chosen);
    setMsg(r.ok ? "" : r.message);
    if (r.ok) { setSent(true); setOpen(false); }
  });
  return (
    <li id={`role-${role.id}`} data-opening data-shown={n} className="relative scroll-mt-24 overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow)]">
      {sent && <Celebrate />}
      <div className="px-6 pt-6 sm:px-8 sm:pt-7">
        <p className="text-[14px] text-muted">{role.org_name}, {KIND_LABEL[role.kind].toLowerCase()}{role.place && (/^remote$/i.test(role.place) ? ", remote" : ` in ${role.place}`)}</p>
        <h2 className="mt-1 text-[1.5rem] leading-tight font-medium tracking-[-0.025em] text-balance sm:text-[1.75rem]">{role.title}</h2>
        {role.about && <p className="mt-2.5 max-w-[64ch] text-[15px] leading-relaxed text-text-2">{role.about}</p>}
      </div>
      <ul aria-label={`What ${role.org_name} needs, and what you've had signed`} className="mt-5 border-t border-line">
        {match.needs.map((x) => {
          const f = by.get(x.results[0]);
          return (
            <li key={x.need} data-need={f ? "shown" : "gap"} className="grid gap-x-6 gap-y-1.5 border-b border-line px-6 py-4 sm:grid-cols-[11rem_minmax(0,1fr)] sm:px-8">
              <p className="text-[15px] font-medium">{x.need}</p>
              {f ? (
                <div className="flex min-w-0 items-start gap-2.5">
                  <Seal size={20} className="mt-px shrink-0" />
                  <div className="min-w-0">
                    <Link href={`/v/${encodeURIComponent(f.id)}`} prefetch={false} className="text-[15px] leading-snug underline-offset-4 hover:underline">{f.title}</Link>
                    <p className="mt-0.5 text-[13.5px] text-muted">{x.why ? `${x.why} ` : ""}Signed by {f.signers[0]?.name ?? "someone who saw it"}.</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span aria-hidden="true" className="size-5 shrink-0 rounded-full border-2 border-dashed border-wait" />
                  <span className="text-[15px] text-muted">Nothing signed shows this yet</span>
                  {!state && <Link href={getSigned(x.need, role, x === gap ? match.next : "")} className="text-[14px] font-medium underline underline-offset-4">Get it signed</Link>}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="px-6 py-5 sm:px-8 sm:py-6">
        {state || sent ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <p role="status" className={cn("inline-flex items-center gap-2 text-[15px] font-medium", state === "closed" ? "text-muted" : "text-ok")}>{state !== "closed" && <Check className="size-4.5" aria-hidden="true" />}{STATE_LINE[state ?? "sent"]}</p>
            {role.my_sent_at && <span className="text-[13.5px] text-muted" suppressHydrationWarning>Sent {timeAgo(role.my_sent_at)}</span>}
            {state === "talking" ? <Link href="/messages" className={cn(ink, "ml-auto")}><MessageSquare className="size-4" /> Open messages</Link>
              : state !== "closed" && <button type="button" disabled={pending} onClick={() => start(async () => { const r = await takeBackProof(role.id); setSent(false); setMsg(r.ok ? "" : r.message); })} className={cn(quiet, "ml-auto")}>Take it back</button>}
          </div>
        ) : open ? (
          <div role="group" aria-label={`Send your proof to ${role.org_name}`}>
            <label className="block text-[14px] font-medium" htmlFor={`note-${role.id}`}>Your note to {role.org_name}</label>
            <textarea id={`note-${role.id}`} value={note ?? match.note} maxLength={MAX_NOTE} onChange={(e) => setNote(e.target.value)} rows={4} className="field-well mt-2 w-full resize-y rounded-2xl px-4 py-3 text-[15px] leading-relaxed outline-none [field-sizing:content]" />
            <fieldset className="mt-4">
              <legend className="text-[14px] font-medium">Signed results that go with it</legend>
              <div className="mt-2 flex flex-col gap-1">
                {[...facts].sort((a, b) => Number(proofIds(match).includes(b.id)) - Number(proofIds(match).includes(a.id))).slice(0, 8).map((f) => (
                  <label key={f.id} className="-mx-2 flex cursor-pointer items-start gap-3 rounded-xl px-2 py-2 transition hover:bg-hover">
                    <input type="checkbox" checked={chosen.includes(f.id)} onChange={(e) => setPicks(e.target.checked ? [...chosen, f.id] : chosen.filter((id) => id !== f.id))} className="mt-0.5 size-5 accent-[var(--ok)]" />
                    <span className="min-w-0 text-[15px] leading-snug">{f.title}<span className="block text-[13px] text-muted">Signed by {f.signers[0]?.name ?? "someone who saw it"}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="mt-3 text-[13px] text-muted">They get your name, your headline, this note and these results. Not your email.</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" onClick={send} disabled={pending || !chosen.length} className={ink}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send to {role.org_name}</button>
              <button type="button" onClick={() => setOpen(false)} className={quiet}>Not now</button>
            </div>
          </div>
        ) : n > 0 ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <p className="min-w-0 flex-1 basis-56 text-[15px] text-text-2">{n === total ? "Your signed work shows everything they ask for." : `Your signed work shows ${n} of the ${total} things they ask for.`}{match.next && gap && <span className="mt-0.5 block text-[14px] text-muted">For {gap.need}: {match.next}</span>}</p>
            <button type="button" onClick={() => setOpen(true)} className={ink}><Send className="size-4" /> Send my proof</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <p className="min-w-0 flex-1 basis-56 text-[15px] text-text-2">{match.next || "One signed result on any of these is enough to answer them."}</p>
            {gap && <Link href={getSigned(gap.need, role, match.next)} className={ink}><Ember size={18} /> Get one signed <ArrowUpRight className="size-4" /></Link>}
          </div>
        )}
        {msg && <p role="alert" className="mt-3 text-[14px] text-danger">{msg}</p>}
      </div>
    </li>
  );
}
