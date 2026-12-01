"use client";
import { Check, GraduationCap, Loader2, ScrollText, X } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { chipCls } from "@/components/app/page-ui";
import { Button, Field, inputCls } from "@/components/ui";
import { COMMUNITY_FIELDS, LIMITS, PRIVACY, TYPES } from "@/lib/communities";
import { ALL_TOPICS, cn } from "@/lib/forge";
import { STUDY_LIMITS } from "@/lib/study";
import { STARTER_RULES } from "@/lib/club-setup";
import { submitWithoutReset } from "@/lib/submit";
import { emailAtDomain, schoolDomain } from "@/lib/school-domain";
import { createCommunity, type CreateState } from "./actions";
import { CommunityBadge } from "./_components/badge";


// `term`: this term ("Spring 2027") once study groups are on (supabase/study-groups.sql), else null.
// `school`: offer "This club operates under a university" (FIX-237, step 89), with your sign-in `email`,
// which the request goes from.
export function CreateCommunity({ interests, field, term, startType = "field", school = false, email = "" }: { interests: string[]; field: string; term: string | null; startType?: string; school?: boolean; email?: string }) {
  const [state, action, pending] = useActionState<CreateState, FormData>(createCommunity, { ok: false, message: "" });
  const [underSchool, setUnderSchool] = useState(false);
  const [schoolSite, setSchoolSite] = useState("");
  const schoolHost = schoolDomain(schoolSite);
  const [type, setType] = useState(startType);
  const [course, setCourse] = useState("");
  const study = type === "study" && term !== null;
  const [privacy, setPrivacy] = useState("public");
  const [topics, setTopics] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [rules, setRules] = useState("");
  // Same minimums the server enforces (createSchema in actions.ts).
  // Typed before the page finished loading (slow phones)? The text is in the box but not in state yet:
  // pick it up once, so the counters, preview and Create button match what's on screen.
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const f = formRef.current;
    if (!f) return;
    const v = (n: string) => (f.elements.namedItem(n) as HTMLInputElement | HTMLTextAreaElement | null)?.value ?? "";
    const raf = requestAnimationFrame(() => { if (v("name")) setName(v("name")); if (v("about")) setAbout(v("about")); if (v("rules")) setRules(v("rules")); });
    return () => cancelAnimationFrame(raf);
  }, []);
  const ready = name.trim().length >= 3 && about.trim().length >= 1 && (!study || course.trim().length >= 2);
  const options = [...new Set([...interests, ...ALL_TOPICS])];
  const pill = "relative rounded-2xl border border-line px-4 py-3 text-left text-sm transition hover:border-line-strong aria-pressed:border-text aria-pressed:bg-raised";
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
    <form ref={formRef} onSubmit={submitWithoutReset(action)} className="flex flex-col gap-5">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Start a community</h2>
        <p className="mt-1 text-sm text-muted">Takes about a minute. You can change everything later in Manage.</p>
      </div>
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="privacy" value={privacy} />
      {topics.map((t) => <input key={t} type="hidden" name="topics" value={t} />)}
      <Field label="Name" count={name.length} max={LIMITS.name}><input name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.name} placeholder="e.g. State Robotics Club" className={inputCls} required /></Field>
      <Field label="What's it for?" count={about.length} max={LIMITS.about} hint="One or two sentences: what you build and when you meet."><textarea name="about" value={about} onChange={(e) => setAbout(e.target.value)} maxLength={LIMITS.about} rows={3} placeholder="e.g. We design, machine and fly student rockets. Build nights Thursdays at 7 in Eng 210." className={cn(inputCls, "h-auto resize-none py-3")} required /></Field>
      <Field label="Main field">
        <select name="field" defaultValue={field || COMMUNITY_FIELDS[0]} className={inputCls}>{COMMUNITY_FIELDS.map((f) => <option key={f}>{f}</option>)}</select>
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-text-2">Type</legend>
        <div className="grid grid-cols-2 gap-2">{TYPES.map((t) => <button key={t.id} type="button" aria-pressed={type === t.id} onClick={() => setType(t.id)} className={pill}>{t.label}{type === t.id && <Check className="absolute top-3 right-3 size-4" />}</button>)}</div>
      </fieldset>
      {study && (
        <div className="-mt-1 grid grid-cols-1 gap-4 rounded-3xl border border-line bg-surface-2/60 p-4 sm:grid-cols-2">
          <p className="text-sm text-text-2 sm:col-span-2">A study group is for one course and one term. Whoever leads its sessions gets it on their profile as proof, once other members confirm it.</p>
          <Field label="Course" count={course.length} max={STUDY_LIMITS.course}><input name="course" value={course} onChange={(e) => setCourse(e.target.value)} maxLength={STUDY_LIMITS.course} placeholder="e.g. CHEM 201" className={inputCls} required /></Field>
          <Field label="Term"><input name="term" defaultValue={term ?? ""} maxLength={STUDY_LIMITS.term} className={inputCls} required /></Field>
          <div className="sm:col-span-2"><Field label="When and where you meet" optional><input name="meets" maxLength={STUDY_LIMITS.meets} placeholder="e.g. Tuesdays 7pm, Library room 3" className={inputCls} /></Field></div>
        </div>
      )}
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-text-2">Who can join</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {PRIVACY.map((p) => (
            <button key={p.id} type="button" aria-pressed={privacy === p.id} onClick={() => setPrivacy(p.id)} className={pill}>
              <span className="font-medium">{p.label}</span><span className="mt-0.5 block text-xs text-faint">{p.hint}</span>
              {privacy === p.id && <Check className="absolute top-3 right-3 size-4" />}
            </button>
          ))}
        </div>
      </fieldset>
      <Field label="Topics" optional count={topics.length} max={3} hint="Helps the right people find you in Discover.">
        <select value="" disabled={topics.length >= 3} onChange={(e) => { const t = e.target.value; if (t && !topics.includes(t)) setTopics([...topics, t].slice(0, 3)); }} className={inputCls}>
          <option value="">{topics.length >= 3 ? "Up to 3 topics" : "Add a topic…"}</option>
          {options.map((t) => <option key={t} value={t} disabled={topics.includes(t)}>{t}</option>)}
        </select>
      </Field>
      {topics.length > 0 && <div className="-mt-3 flex flex-wrap gap-1.5">{topics.map((t) => <button key={t} type="button" onClick={() => setTopics(topics.filter((x) => x !== t))} className={cn(chipCls, "inline-flex items-center gap-1")} aria-label={`Remove ${t}`}>#{t} <X className="size-3" /></button>)}</div>}
      <Field label="Rules" optional count={rules.length} max={LIMITS.rules} hint="One per line. Shown on the club's About tab.">
        <textarea name="rules" value={rules} onChange={(e) => setRules(e.target.value)} maxLength={LIMITS.rules} rows={4} className={cn(inputCls, "h-auto resize-y py-3")} />
      </Field>
      {!rules && <button type="button" onClick={() => setRules(STARTER_RULES)} className="-mt-3 inline-flex items-center gap-1.5 self-start text-xs font-medium text-text-2 underline-offset-4 hover:underline"><ScrollText className="size-3.5" /> Use starter rules</button>}
      {/* Ask to be listed under your university now, or later from Manage → School. The school (or the
          Brazework team, until the school is set up) approves it, and the club gets its badge. */}
      {school && (
        <div className="rounded-3xl border border-line bg-surface-2/60 p-4">
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="underSchool" checked={underSchool} onChange={(e) => setUnderSchool(e.target.checked)} className="mt-0.5 size-4 accent-current" />
            <span><span className="inline-flex items-center gap-1.5 font-medium"><GraduationCap className="size-4 text-muted" /> This club operates under a university</span>
              <span className="mt-0.5 block text-xs text-faint">Once the school approves, the club shows the school&apos;s club badge (&ldquo;University of Hartford club&rdquo;) and is listed among its clubs. You can also do this later.</span></span>
          </label>
          {underSchool && (
            <div className="mt-4 flex flex-col gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="School"><input name="schoolName" maxLength={120} placeholder="University of Hartford" className={inputCls} required /></Field>
                <Field label="School website"><input name="schoolWebsite" value={schoolSite} onChange={(e) => setSchoolSite(e.target.value)} placeholder="https://hartford.edu" className={inputCls} required /></Field>
              </div>
              <Field label="Proof the club is part of the school" hint="A page on the school's site that lists your club works best."><input name="schoolEvidence" type="url" placeholder="https://… the club's page in the school's student-organization directory" className={inputCls} required /></Field>
              {schoolHost && !emailAtDomain(email, schoolHost)
                ? <p role="note" className="text-sm text-text-2">The request goes from an @{schoolHost} email, so the school knows you study there, and you&apos;re signed in as {email}. Your club is still created; change your email in Settings, or have an officer with an @{schoolHost} address send it from Manage → School.</p>
                : <p className="text-xs text-faint">Sent from your confirmed address{email ? `, ${email}` : ""}.</p>}
            </div>
          )}
        </div>
      )}
      {state.message && !state.ok && <p role="alert" className="text-sm text-danger">{state.message}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={pending || !ready}>{pending && <Loader2 className="size-4 animate-spin" />} {pending ? "Creating…" : "Create community"}</Button>
        {!ready && <span className="text-sm text-muted">{study && name.trim().length >= 3 && about.trim() ? "Add the course." : "Add a name and a line about what it's for."}</span>}
      </div>
    </form>
    {/* What members will see in Discover, updating as you type. */}
    <aside className="hidden lg:block" aria-label="Preview">
      <div className="sticky top-24">
        <div className="mb-2 text-xs font-medium text-muted">Preview</div>
        <div className="border border-line bg-surface overflow-hidden rounded-2xl">
          <div className="cover-empty h-20" />
          <div className="flex gap-3 p-4">
            <CommunityBadge id="preview" name={name || "Your club"} className="relative z-10 -mt-9 border-4 border-surface" />
            <div className="min-w-0">
              <div className="truncate font-semibold">{name || "Your club"}</div>
              <div className="text-xs text-muted">1 member · {PRIVACY.find((p) => p.id === privacy)?.label}</div>
            </div>
          </div>
          <p className="line-clamp-3 px-4 text-sm text-text-2">{about || "What you build and when you meet shows here."}</p>
          <div className="flex flex-wrap gap-1 p-4">{(topics.length ? topics : ["Topic"]).map((t) => <span key={t} className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-muted">#{t}</span>)}</div>
        </div>
      </div>
    </aside>
    </div>
  );
}
