"use client";
import { useState, useTransition } from "react";
import { markQuestion } from "@/app/(company)/employers/roles/actions";
import { MARKS, type Mark, type Marked } from "@/lib/torch/brief";

// After the call: how did the answer go? One press saves it; press again to take it back. The note is
// optional and saves when you leave it. Only the company's own team ever sees either.
export function MarkQuestion({ id, question, saved }: { id: string; question: number; saved?: Marked }) {
  const [mark, setMark] = useState<Mark | "">(saved?.mark ?? "");
  const [note, setNote] = useState(saved?.note ?? "");
  const [said, setSaid] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const save = (m: Mark | "", n: string, before: Mark | "") => start(async () => {
    try {
      const r = await markQuestion(id, question, m, n);
      setSaid(r); if (!r.ok) setMark(before);
    } catch { setMark(before); setSaid({ ok: false, message: "That didn't save. Check your connection and try again." }); }
  });
  const press = (m: Mark) => { const next = mark === m ? "" : m; const before = mark; setMark(next); if (!next) setNote(""); save(next, next ? note : "", before); };
  return (
    <div className="mark">
      <p className="text-[max(13px,0.875rem)] font-medium" id={`mark-${question}`}>After the call: how did they answer?</p>
      <div className="mark-track" role="group" aria-labelledby={`mark-${question}`}>
        {MARKS.map((m) => <button key={m.id} type="button" className="mark-key" data-mark={m.id} aria-pressed={mark === m.id} disabled={pending} onClick={() => press(m.id)}>{m.label}</button>)}
      </div>
      {mark && mark !== "not_asked" && (
        <textarea aria-label={`Note on question ${question}, optional`} value={note} maxLength={1000} rows={1} placeholder="What did they say? (optional)" className="ti-in mt-2.5 text-[0.9375rem]!"
          onChange={(e) => setNote(e.target.value)} onBlur={() => { if (note.trim() !== (saved?.note ?? "") || said) save(mark, note, mark); }} />
      )}
      <p role={said && !said.ok ? "alert" : "status"} className={`mt-2 min-h-5 text-[max(12px,0.8125rem)] ${said && !said.ok ? "text-danger" : "text-muted"}`}>{pending ? "Saving…" : said?.message ?? (mark ? "Saved. Only your team sees this." : "Only your team sees this.")}</p>
    </div>
  );
}
