// What your work adds up to, in words (the Progress page). Pure, so it's tested (tests/story.test.ts). It counts what
// happened and never turns it into a rate, a rank or a run of days.
export type Moment = { id: string; kind: "signed" | "waiting" | "draft" | "started"; title: string; by: string; at: string; project: string; on: string; hidden: boolean };

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const count = (n: number, one: string, many: string) => `${WORDS[n] ?? n} ${n === 1 ? one : many}`;
const names = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

export function soFar(all: Moment[], first: string): { lead: string; rest: string } {
  const signed = all.filter((m) => m.kind === "signed"), waiting = all.filter((m) => m.kind === "waiting"), by = [...new Set(signed.map((m) => m.by).filter(Boolean))];
  if (!all.length) return { lead: `${first}, this is where your work adds up.`, rest: "Show one thing you made and it starts here." };
  const work = new Set(all.map((m) => m.project)).size;
  return {
    lead: signed.length ? `${first}, ${count(signed.length, "result", "results")} of yours ${signed.length === 1 ? "is" : "are"} signed.` : `${first}, you have ${count(work, "project", "projects")} here.`,
    rest: [signed.length && by.length ? `${names(by.slice(0, 3))}${by.length > 3 ? " and others" : ""} saw it happen and put ${by.length === 1 ? "a name" : "their names"} to it.` : signed.length ? "" : "Nothing is signed yet.", waiting.length ? `${count(waiting.length, "more is", "more are").replace(/^./, (c) => c.toUpperCase())} waiting for an answer.` : ""].filter(Boolean).join(" "),
  };
}

/** The one thing worth doing now: an ask that's gone quiet, then a result nobody has signed, then work with nothing said about it. */
export function nextOne(all: Moment[]): { title: string; body: string; go: string; href?: string; project?: string } {
  const at = (k: Moment["kind"]) => all.find((m) => m.kind === k), draft = at("draft"), started = at("started"), waiting = all.filter((m) => m.kind === "waiting").at(-1);
  if (draft) return { title: `Get “${draft.title}” signed`, body: "Someone saw it happen. Ask them to put their name to it: they get one page and need no account.", go: "Ask who saw it", href: `/projects/${draft.project}#milestones`, project: draft.project };
  if (started) return { title: `Say what happened with ${started.title}`, body: "What did you test, fix or measure? One result with a number is what people ask about.", go: "Tell Torch", href: `/copilot?q=${encodeURIComponent(`Help me find the result worth signing in my project ${started.title}`)}`, project: started.project };
  if (waiting) return { title: waiting.by ? `${waiting.by} hasn't answered yet` : "One ask hasn't been answered yet", body: `You asked about “${waiting.title}”. A short, friendly nudge usually does it.`, go: "Open the ask", href: `/projects/${waiting.project}#milestones`, project: waiting.project };
  return all.length ? { title: "What have you done since?", body: "A photo and a sentence is plenty. Torch tidies it and finds the result worth signing.", go: "Log work" } : { title: "Show one thing you made", body: "A part, a fix, a test, a script. A photo and a sentence is plenty.", go: "Log work" };
}

export function byMonth(all: Moment[], now: number): { key: string; label: string; says: string; list: Moment[] }[] {
  const out: { key: string; label: string; says: string; list: Moment[] }[] = [], year = new Date(now).getUTCFullYear();
  for (const m of all) {
    const key = m.at.slice(0, 7), d = new Date(`${key}-15T00:00:00Z`);
    let g = out.find((x) => x.key === key);
    if (!g) out.push((g = { key, label: d.toLocaleDateString("en-US", { month: "long", ...(d.getUTCFullYear() === year ? {} : { year: "numeric" }), timeZone: "UTC" }), says: "", list: [] }));
    g.list.push(m);
  }
  for (const g of out) { const n = g.list.filter((m) => m.kind === "signed").length, rest = g.list.length - n; g.says = [n && `${n} signed`, rest && `${rest} ${n ? "more " : ""}logged`].filter(Boolean).join(", "); }
  return out;
}
