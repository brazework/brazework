"use client";
import { Check, CircleSlash, FolderKanban, Hourglass, Link2, Plus, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/forge";
import type { CardOutcome } from "@/lib/ember-thread";
import { chatOverview, type Done, type TorchMsg } from "@/lib/torch-chat";

// The overview beside a chat with Torch: what this chat made and where each thing stands, what Torch
// opened to make it, and the record it all adds to. Your own numbers, the same ones Record shows.
export type Workspace = { projects: { id: string; title: string; status: string }[]; signed: number; waiting: number; unread: number };

const STATE: Record<CardOutcome["state"], { icon: typeof Check; said: string; tone: string }> = {
  confirmed: { icon: Check, said: "Done", tone: "text-ok" },
  open: { icon: Hourglass, said: "Waiting for you", tone: "text-wait" },
  failed: { icon: TriangleAlert, said: "Didn't go through", tone: "text-danger" },
  dismissed: { icon: CircleSlash, said: "Dismissed", tone: "text-faint" },
};
const head = "text-[13px] font-medium text-text";
const row = "-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] text-text-2 transition hover:bg-hover hover:text-text";

/** Signed and waiting, as two numbers you can open. */
export function Standing({ w, className }: { w: Workspace; className?: string }) {
  return (
    <dl className={cn("flex gap-8", className)}>
      {[{ label: "Signed", n: w.signed, href: "/profile#proof", tone: w.signed ? "text-ok" : "text-text" }, { label: "Waiting to be signed", n: w.waiting, href: "/projects", tone: w.waiting ? "text-wait" : "text-text" }].map((s) => (
        <Link key={s.label} href={s.href} className="group flex flex-col-reverse justify-end">
          <dt className="mt-1 text-[12.5px] text-muted group-hover:text-text">{s.label}</dt>
          <dd className={cn("text-[2rem] leading-none font-[300] tracking-[-0.04em] tabular-nums", s.tone)}>{s.n}</dd>
        </Link>
      ))}
    </dl>
  );
}

export function Overview({ w, msgs, done }: { w: Workspace | null; msgs: TorchMsg[]; done: Done }) {
  const { cards, opened } = chatOverview(msgs, done);
  return (
    <div className="space-y-8">
      <section aria-labelledby="ov-chat">
        <h2 id="ov-chat" className={head}>Made in this chat</h2>
        {cards.length ? (
          <ul className="mt-3 space-y-3">
            {cards.map((c, i) => {
              const s = STATE[c.state];
              return (
                <li key={i} className="flex gap-2.5 text-[13.5px] leading-snug">
                  <s.icon className={cn("mt-px size-4 shrink-0", s.tone)} aria-hidden="true" />
                  <span className="min-w-0"><span className="block text-pretty text-text">{c.label?.trim() || "A card"}</span><span className="block text-[12.5px] text-muted">{s.said}</span></span>
                </li>
              );
            })}
          </ul>
        ) : <p className="mt-2 text-[13px] leading-relaxed text-muted">Nothing yet. Tell Torch what you did, and the card it writes is listed here.</p>}
      </section>
      {opened.length > 0 && (
        <section aria-labelledby="ov-read">
          <h2 id="ov-read" className={head}>Torch read</h2>
          <ul className="mt-2">
            {opened.map((g, i) => (
              <li key={i}>{g.url ? <a href={g.url} target="_blank" rel="noopener noreferrer nofollow" className={row}><Link2 className="size-4 shrink-0 text-muted" aria-hidden="true" /><span className="truncate">{g.title || g.host}</span></a> : <span className="flex items-center gap-2.5 py-1.5 text-[13.5px] text-text-2">{g.title}</span>}</li>
            ))}
          </ul>
        </section>
      )}
      {w && (
        <section aria-labelledby="ov-record">
          <h2 id="ov-record" className={head}>Your record</h2>
          <Standing w={w} className="mt-4" />
          <ul className="mt-5">
            {w.projects.map((p) => <li key={p.id}><Link href={`/projects/${p.id}`} className={row}><FolderKanban className="size-4 shrink-0 text-muted" aria-hidden="true" /><span className="truncate">{p.title}</span>{p.status === "completed" && <span className="ml-auto shrink-0 text-[12px] text-muted">Done</span>}</Link></li>)}
            {!w.projects.length && <li><Link href="/projects" className={row}><Plus className="size-4 text-muted" aria-hidden="true" /> Add your first project</Link></li>}
          </ul>
        </section>
      )}
      <p className="text-[12.5px] leading-relaxed text-muted">Torch reads your work when you ask. It never signs or verifies any of it.</p>
    </div>
  );
}
