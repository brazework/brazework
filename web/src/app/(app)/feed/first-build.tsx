"use client";
import { ArrowRight, Hammer, Loader2, PenLine } from "lucide-react";
import { Gem } from "@/components/app/gem";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { BUILD_KEY, cleanBuild, firstBuildCopy } from "@/lib/front-door";
import { startProject } from "@/lib/projects";

// "What are you building this semester?" (Linear FIX-71): for members with no project yet, one box
// that starts their first one. After that, every post links to it on its own. Someone who works is
// asked what they're working on, with no semester or club in it (lib/front-door.ts firstBuildCopy).
const noStore = () => () => {};
const readBuild = () => { try { return cleanBuild(localStorage.getItem(BUILD_KEY) ?? ""); } catch { return ""; } };

export function FirstBuild({ first, chapter, student = true }: { first: string; chapter?: string | null; student?: boolean }) {
  const copy = firstBuildCopy({ first, chapter, student });
  // The line they typed on the landing page (lib/front-door.ts) is waiting here, ready to start,
  // until they type something else. Read from this browser only (nothing on the server's render).
  const waiting = useSyncExternalStore(noStore, readBuild, () => "");
  const [typed, setText] = useState<string | null>(null);
  const text = typed ?? waiting;
  const carried = typed === null && waiting !== "";
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const forget = () => { try { localStorage.removeItem(BUILD_KEY); } catch {} };
  return (
    // One clean row (2026-11-26): the question is the box's placeholder (and its label, for screen
    // readers), the button beside it, and one quiet line under it. No icon or heading.
    // Desk redesign (2026-11-30): it is Home's log box until you have a project (FirstStep below), in
    // the same flat panel and sizes as the box it stands in for.
    // Premium pass (2026-12-01): a raised panel; the field is a recessed well led by a lit tile; the
    // button is ink with light on it; the example is a chip that fills the field when tapped.
    <section aria-label="Your first build" className="panel-raised rounded-2xl p-3 sm:p-3.5">
      <form onSubmit={(e) => { e.preventDefault(); setError(""); start(async () => { const r = await startProject(text); if (r.ok) { forget(); router.refresh(); } else setError(r.message); }); }}>
        <label htmlFor="first-build" className="sr-only">{copy.ask}</label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="field-well flex h-12 min-w-0 items-center gap-2.5 rounded-xl pr-3 pl-3.5 min-[400px]:pl-2 sm:flex-1">
            <Gem tone="brand" size="sm" className="max-[399px]:hidden"><Hammer /></Gem>
            <input id="first-build" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} autoComplete="off"
              placeholder={copy.ask.replace(/, [^?]+\?$/, "?")}
              className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted sm:text-[15px]" />
          </div>
          <button type="submit" disabled={pending || text.trim().length < 3} className="btn-ink inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium">
            {pending ? <Loader2 className="size-4 animate-spin" /> : null} Start my build <ArrowRight className="size-4" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 px-1 text-[13px] text-muted">
          {carried ? <span>What you typed on the way in. Change it, or start as it is.</span> : <>
            <span>For example</span>
            <button type="button" onClick={() => setText(copy.example)} className="inline-flex h-7 items-center rounded-full border border-line bg-surface-2/60 px-3 text-[13px] text-text-2 transition hover:border-line-strong hover:text-text">{copy.example}</button>
            <span className="basis-full sm:basis-auto">{copy.why}</span>
          </>}
        </div>
        {error && <p role="alert" className="mt-1.5 px-1 text-sm text-danger">{error}</p>}
      </form>
    </section>
  );
}

// Home's log section for a member with no project yet (desk redesign, 2026-11-30): one box, the
// first-project question, so a new member sees one clear first step instead of two text boxes. The
// usual log box (`children`) is one tap away, for posting an update before starting a project.
export function FirstStep({ children, ...build }: { children: React.ReactNode; first: string; chapter?: string | null; student?: boolean }) {
  const [post, setPost] = useState(false);
  if (post) return <>{children}</>;
  return (
    <>
      <FirstBuild {...build} />
      <button type="button" onClick={() => setPost(true)} className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-[13px] text-muted transition hover:bg-hover hover:text-text"><PenLine className="size-3.5" aria-hidden="true" /> Post an update instead</button>
    </>
  );
}
